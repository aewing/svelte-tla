// What the files of a run belong to. A project finds modules, `find(name, from)`, and gives the JavaScript of a file,
// `read(path, kind)`. The engine sends the description of the project with each question, so nothing is kept here that is not
// worked out from that.
import { existsSync } from 'node:fs';
import { ComponentCheck } from './component.mjs';

const kinds = { component: ComponentCheck },
	known = new Map();
// The projects of the gates are not in what users install.
if (existsSync(new URL('harness', import.meta.url))) {
	const [{ PageTests }, { SvelteTests }] = await Promise.all([import('./harness/pages.mjs'), import('./harness/project.mjs')]);
	Object.assign(kinds, { 'svelte-tests': SvelteTests, 'page-tests': PageTests });
}

export function project_of(description) {
	const key = JSON.stringify(description);
	if (!known.has(key)) known.set(key, new kinds[description.kind](description));
	return known.get(key);
}
