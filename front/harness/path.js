// The parts of node:path that Svelte's tests use, for paths with slashes.
export function normalize(path) {
	const rooted = path.startsWith('/'),
		out = [];
	for (const part of path.split('/')) {
		if (part === '' || part === '.') continue;
		if (part === '..' && out.length && out.at(-1) !== '..') out.pop();
		else if (part !== '..' || !rooted) out.push(part);
	}
	const text = out.join('/') + (path.endsWith('/') && out.length ? '/' : '');
	return rooted ? `/${text}` : text || '.';
}
export const join = (...parts) => normalize(parts.filter(Boolean).join('/') || '.');
export function resolve(...parts) {
	let path = '';
	for (const part of ['/', ...parts]) if (part) path = part.startsWith('/') ? part : `${path}/${part}`;
	const whole = normalize(path);
	return whole.length > 1 && whole.endsWith('/') ? whole.slice(0, -1) : whole;
}
export function dirname(path) {
	const at = path.replace(/\/+$/, '').lastIndexOf('/');
	return at < 0 ? '.' : at === 0 ? '/' : path.slice(0, at);
}
export function basename(path, ending = '') {
	const name = path.replace(/\/+$/, '').split('/').at(-1);
	return ending && name !== ending && name.endsWith(ending) ? name.slice(0, -ending.length) : name;
}
export const extname = (path) => /[^/.][^/]*(\.[^/.]*)$/.exec(path)?.[1] ?? '';
export function relative(from, to) {
	const a = resolve(from).split('/').filter(Boolean),
		b = resolve(to).split('/').filter(Boolean);
	let same = 0;
	while (same < a.length && a[same] === b[same]) same++;
	return [...a.slice(same).map(() => '..'), ...b.slice(same)].join('/');
}
export const isAbsolute = (path) => path.startsWith('/');
export const sep = '/';
export default { normalize, join, resolve, dirname, basename, extname, relative, isAbsolute, sep };
