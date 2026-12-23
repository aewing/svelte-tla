// Runs a share of the tests on the reference engine, in its own process so that one test cannot disturb the gate.
// Each result is sent, and has left this process, before the next test starts. If a test then crashes or hangs this
// process, the parent knows which one it was.
import { run_one } from './v8.mjs';

// A module that waits for itself never settles. Without a deadline it would hold up its whole share.
const late = () => new Promise((done) => setTimeout(done, 8000, 'fail: never settled').unref());
const send = (message) => new Promise((done) => process.send(message, done));

process.on('unhandledRejection', () => {});
process.on('uncaughtException', () => {});
process.on('message', async ({ suite, tests, options }) => {
	for (const test of tests) {
		const start = performance.now();
		let result;
		try { result = await Promise.race([run_one(suite, test, options), late()]); } catch (e) { result = `fail: harness ${String(e?.message ?? e).slice(0, 150)}`; }
		if (process.env.SLOW && performance.now() - start > 1500) process._rawDebug(`${Math.round(performance.now() - start)} ms ${test.id} ${result}`);
		await send([test.id, result]);
	}
	process.exit(0);
});
await send('ready');
