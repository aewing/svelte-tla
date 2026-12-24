// Asks front/config.mjs and waits for the answer, because the engine waits for each file. A thread listens to that process while
// this one sleeps.
import { fork } from 'node:child_process';
import { join } from 'node:path';
import { isMainThread, MessageChannel, parentPort, receiveMessageOnPort, Worker, workerData } from 'node:worker_threads';

if (!isMainThread && workerData?.asks_config) {
	const { list, root, bell, port } = workerData,
		tell = (answer) => {
			port.postMessage(answer);
			Atomics.store(bell, 0, 1);
			Atomics.notify(bell, 0);
		},
		child = fork(join(import.meta.dirname, 'config.mjs'), list, { cwd: root, stdio: ['ignore', 'ignore', 'ignore', 'ipc'] });
	child.on('message', tell);
	child.on('exit', (code) => tell({ error: `loading it ended with ${code}` }));
	parentPort.on('message', (m) => child.connected && child.send(m));
}

export class ProjectConfig {
	constructor(root, vite, svelte, compiler) {
		const { port1, port2 } = new MessageChannel();
		this.port = port1;
		this.bell = new Int32Array(new SharedArrayBuffer(4));
		this.worker = new Worker(new URL(import.meta.url), {
			workerData: { asks_config: true, list: [root, vite, svelte, compiler], root, bell: this.bell, port: port2 },
			transferList: [port2]
		});
		this.worker.unref();
		this.port.unref();
		this.about = this.wait();
	}
	wait() {
		for (;;) {
			const got = receiveMessageOnPort(this.port);
			if (got !== undefined) {
				Atomics.store(this.bell, 0, 0);
				if (got.message.error !== undefined) throw new Error(got.message.error);
				return got.message.value;
			}
			Atomics.store(this.bell, 0, 0);
			if (Atomics.wait(this.bell, 0, 0, 1000) === 'timed-out' && (this.waited = (this.waited ?? 0) + 1) > 60)
				throw new Error('loading it takes more than a minute');
		}
	}
	/** { code, options }: a file as the preprocessors leave it, and the options to compile it with. */
	file(file, text) {
		this.waited = 0;
		this.worker.postMessage({ file, text });
		return this.wait();
	}
}
