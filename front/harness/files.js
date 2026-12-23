// The parts of node:fs and tinyglobby that Svelte's tests use. What they write stays with the front end, in memory.
import { resolve } from './path.js';

const { ask } = globalThis.__host;
export const readFileSync = (path) => ask('read', resolve(path));
export const existsSync = (path) => ask('exists', resolve(path));
export const readdirSync = (path) => ask('names', resolve(path));
export const writeFileSync = (path, text) => {
	ask('write', resolve(path), String(text));
};
export const rmSync = (path) => {
	ask('remove', resolve(path));
};
export const mkdirSync = () => {};
export function statSync(path) {
	const kind = ask('kind', resolve(path));
	return { isFile: () => kind === 'file', isDirectory: () => kind === 'folder', mtimeMs: 0 };
}
export function globSync(pattern, { cwd = '.', ignore = [], absolute = false } = {}) {
	return ask('glob', pattern, resolve(cwd), ignore).map((name) => (absolute ? resolve(cwd, name) : name));
}
export default { readFileSync, existsSync, readdirSync, writeFileSync, rmSync, mkdirSync, statSync };
