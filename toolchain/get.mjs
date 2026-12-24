// Fetches pinned tools and test suites: node toolchain/get.mjs blood test262 ...
// Tools are checked against their SHA-256. Suites are checked out at an exact commit.
// Prints one path per name. Files go to SVELTE_TLA_CACHE, or .cache in this repository.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
	chmodSync,
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	renameSync,
	rmSync,
	statSync,
	writeFileSync
} from 'node:fs';
import { basename, join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
export const pins = JSON.parse(readFileSync(join(root, 'toolchain/pins.json'), 'utf8'));
export const cache = resolve(process.env.SVELTE_TLA_CACHE ?? join(root, '.cache'));
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8' });

/** The pin, and the name and size of every file. Notices a cached tool that lost files or was cut short. */
const contents = (dir, sha256) =>
	[
		sha256,
		...readdirSync(dir, { recursive: true })
			.filter((f) => f !== '.complete')
			.sort()
			.map((f) => `${f} ${statSync(join(dir, f)).isFile() ? statSync(join(dir, f)).size : '-'}`)
	].join('\n');

export async function tool(name) {
	const pin = pins.tools[name],
		file = pin.any ?? pin[`${process.platform}-${process.arch}`];
	if (!file) throw new Error(`${name} has no pinned build for ${process.platform}-${process.arch}`);
	const dir = join(cache, 'tools', `${name}-${pin.version}-${file.sha256.slice(0, 12)}`),
		complete = join(dir, '.complete');
	if (existsSync(complete) && readFileSync(complete, 'utf8') === contents(dir, file.sha256)) return dir;
	if (existsSync(dir)) throw new Error(`${dir} is incomplete or changed. Remove it and try again.`);
	const response = await fetch(file.url);
	if (!response.ok) throw new Error(`${file.url}: ${response.status}`);
	const bytes = Buffer.from(await response.arrayBuffer());
	const actual = createHash('sha256').update(bytes).digest('hex');
	if (actual !== file.sha256) throw new Error(`${name}: expected SHA-256 ${file.sha256}, got ${actual}`);
	const partial = `${dir}.partial-${process.pid}`,
		archive = join(partial, basename(file.url));
	mkdirSync(partial, { recursive: true });
	writeFileSync(archive, bytes);
	if (archive.endsWith('.tar.gz')) run('tar', ['-xzf', archive, '-C', partial]);
	if (archive.endsWith('.tar.xz')) run('tar', ['-xJf', archive, '-C', partial]);
	if (archive.endsWith('.zip')) run('unzip', ['-q', archive, '-d', partial]);
	// The modules of this jar are read as text, too.
	if (name === 'community-modules') run('unzip', ['-q', archive, '*.tla', '-d', partial]);
	if (!archive.endsWith('.jar')) rmSync(archive);
	if (name === 'ethos') chmodSync(join(partial, 'ethos'), 0o755);
	writeFileSync(join(partial, '.complete'), contents(partial, file.sha256));
	renameSync(partial, dir);
	return dir;
}

export function suite(name) {
	const pin = pins.suites[name],
		which = createHash('sha256')
			.update(JSON.stringify([pin.commit, pin.paths]))
			.digest('hex')
			.slice(0, 6);
	// Named after the folders it holds as well, so that a copy with fewer folders is not taken for this one.
	const dir = join(cache, 'suites', `${name}-${pin.commit.slice(0, 12)}-${which}`);
	if (existsSync(dir)) {
		// A suite that was edited or only half fetched must not pass for the real one.
		const git = (...args) => run('git', args, dir).trim();
		if (!existsSync(join(dir, '.git')) || git('rev-parse', 'HEAD') !== pin.commit || git('status', '--porcelain'))
			throw new Error(`${dir} is not ${name} at ${pin.commit}. Remove it and try again.`);
		return dir;
	}
	const partial = `${dir}.partial-${process.pid}`;
	mkdirSync(partial, { recursive: true });
	run('git', ['init', '-q'], partial);
	run('git', ['remote', 'add', 'origin', pin.repository], partial);
	run('git', ['sparse-checkout', 'set', '--no-cone', ...pin.paths.map((p) => `/${p}`)], partial);
	run('git', ['fetch', '-q', '--depth', '1', '--filter=blob:none', 'origin', pin.commit], partial);
	run('git', ['-c', 'advice.detachedHead=false', 'checkout', '-q', 'FETCH_HEAD'], partial);
	const actual = run('git', ['rev-parse', 'HEAD'], partial).trim();
	if (actual !== pin.commit) throw new Error(`${name}: expected ${pin.commit}, got ${actual}`);
	renameSync(partial, dir);
	return dir;
}

if (process.argv[1] === import.meta.filename) {
	for (const name of process.argv.slice(2)) {
		if (!pins.tools[name] && !pins.suites[name]) throw new Error(`unknown name: ${name}`);
		console.log(pins.tools[name] ? await tool(name) : suite(name));
	}
}
