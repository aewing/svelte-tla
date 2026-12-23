// What Svelte's own test files need, which no program can do: ask the front end about files, run a script of a page as text, and
// hear about errors that nobody caught.
const to_json = JSON.stringify;
if ($setting('harness')) $define($global(), '__host', {
	ask(...question) {
		let text = '';
		for (let i = 0; i < question.length; i++) text += (i ? ',' : '') + to_json(question[i]);
		const { value, error } = $parseJson($askProject(text), false);
		if (error === undefined) return value;
		const e = new Error(error.message);
		for (const key in error) $define(e, key, error[key], 7);
		throw e;
	},
	run_script: (text) => $evalScript(text),
	context: () => $context(),
	set_context(x) { $setContext(x); },
	on_error(f) { on_error = f; },
	on_rejection(f) { on_rejection = f; }
}, 5);
for (const name in task_functions) $define($global(), name, task_functions[name], 7);
$define($global(), 'console', console, 5);
