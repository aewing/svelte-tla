// Finds the runs in which text is run as code, by watching V8 run them. The product has to refuse exactly these.
import { v8 } from '../engines.mjs';
import { decide, read_answers } from './judge.mjs';

/** `plain` holds V8's answers without anyone watching. Watching changes a few results, so none are taken from here. */
export async function find_text(jobs, plain) {
	const watched = read_answers(
		await v8(
			jobs.map((j) => j.job),
			{ watching: true }
		),
		jobs
	);
	const some = jobs.filter((j) => watched.get(j.job.id)?.ran_text);
	// V8 reports a failed JSON.parse in the same way. Those tests report it, and end the same, even when V8 is told never
	// to run text as code.
	const without = read_answers(
		await v8(
			some.map((j) => j.job),
			{ watching: true, no_text: true }
		),
		some
	);
	const only_json = (j) => without.get(j.job.id)?.ran_text && decide(j, without.get(j.job.id)) === decide(j, plain.get(j.job.id));
	return new Set(some.filter((j) => !only_json(j)).map((j) => j.run.id));
}
