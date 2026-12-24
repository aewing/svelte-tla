// esbuild. The front end runs it, and asks back for what the plugins of a test say.
const { ask } = globalThis.__host;

export async function build({ plugins = [], ...options }) {
	const hooks = { resolve: [], load: [] };
	for (const plugin of plugins)
		await plugin.setup({
			onResolve: (on, f) => {
				hooks.resolve.push({ on, f });
			},
			onLoad: (on, f) => {
				hooks.load.push({ on, f });
			}
		});
	const about = (list) => list.map(({ on }) => ({ filter: on.filter.source, namespace: on.namespace }));
	let step = ask('bundle', options, { resolve: about(hooks.resolve), load: about(hooks.load) });
	while (step.question !== undefined)
		step = ask('bundle_answer', step.question, (await hooks[step.kind][step.hook].f(step.args)) ?? null);
	return { errors: [], warnings: [], outputFiles: step.files.map((text) => ({ text })) };
}
