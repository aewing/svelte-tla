// Runs a share of the jobs on the reference engine, in its own process so that one test cannot disturb the gate.
// Each answer is sent, and has left this process, before the next job starts. If a test then crashes or hangs this
// process, the parent knows which one it was.
import { run_one, watch } from './v8.mjs';

const late = (id) =>
	new Promise((done) =>
		setTimeout(done, 8000, { id, end: 'runtime', error: 'hung', message: 'never settled', printed: [] }).unref()
	);
const send = (message) => new Promise((done) => process.send(message, done));

process.on('unhandledRejection', () => {});
process.on('uncaughtException', () => {});
process.on('message', async ({ jobs, options }) => {
	if (options.watching) watch();
	for (const job of jobs) {
		const start = performance.now();
		const answer = await Promise.race([run_one(job, options), late(job.id)]);
		if (process.env.SLOW && performance.now() - start > 1500)
			process._rawDebug(`${Math.round(performance.now() - start)} ms ${job.file}`);
		await send(answer);
	}
	process.exit(0);
});
await send('ready');
