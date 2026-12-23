// What Svelte's own test files need, which no program can do: ask the front end about files, run a script of a page as text, and
// hear about errors that nobody caught.
const to_json = JSON.stringify;
if ($setting('harness'))
	$define(
		$global(),
		'__host',
		{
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
			/** Clears away what nobody needs any more. It happens on the way to the next call. */
			collect() {
				$collect();
				for (let i = 0; i < 2; i++);
			},
			/** Is kept once no timer is left. */
			all_tasks() {
				return new Promise((done) => {
					const look = () => {
						if (timers.length === 0) done();
						else start_timer(look, $max(timers[timers.length - 1].at - $now(), 0), [], false);
					};
					look();
				});
			},
			/** What Vite gives modules that can be replaced while they run. */
			hot: { accept() {} },
			context: () => $context(),
			set_context(x) {
				$setContext(x);
			},
			on_error(f) {
				on_error = f;
			},
			on_rejection(f) {
				on_rejection = f;
			}
		},
		5
	);
for (const name in task_functions) $define($global(), name, task_functions[name], 7);
$define($global(), 'console', console, 5);
