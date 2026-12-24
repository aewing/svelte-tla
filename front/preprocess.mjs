// node front/preprocess.mjs CONFIG SVELTE FILE < source > result
// Runs the preprocessors of a project on one component. They are asynchronous, and the engine waits for each answer, so they
// get a process of their own.
import { readFileSync, writeSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const [config, svelte, filename] = process.argv.slice(2),
	load = (path) => import(pathToFileURL(path).href),
	// What they print is not a part of the result.
	log = (...list) => console.error(...list);
Object.assign(console, { log, info: log, debug: log });
const compiler = await load(svelte),
	{ code } = await (compiler.default ?? compiler).preprocess(readFileSync(0, 'utf8'), (await load(config)).default.preprocess, {
		filename
	});
for (let rest = Buffer.from(code); rest.length;) rest = rest.subarray(writeSync(1, rest));
// Some keep a process going.
process.exit(0);
