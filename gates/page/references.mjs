// Finds files that the suite's tests name and the pinned part of the suite does not have: node gates/page/references.mjs
// Such a test fails in every browser for a reason of our own, and its subtests would be left out without a trace.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join, normalize, sep } from 'node:path';
import { suite } from '../../toolchain/get.mjs';

const trees = new Map();
/** All files that the whole suite has at the pinned commit, also those that are not fetched. */
export function whole_suite(dir) {
	if (!trees.has(dir))
		trees.set(
			dir,
			new Set(
				execFileSync('git', ['ls-tree', '-r', '--name-only', '-z', 'HEAD'], {
					cwd: dir,
					encoding: 'utf8',
					maxBuffer: 1 << 28
				}).split('\0')
			)
		);
	return trees.get(dir);
}

const name = /(?<=["'(=\s,])\/?(?:\.\.?\/)*[\w.-]+(?:\/[\w.-]+)*\.[a-z0-9]{2,8}(?=["')?#\s>&,])/g;
/** [missing file, the file that names it] for each name in a text that the suite has and `dir` lacks. */
export function missing_files(dir) {
	const all = whole_suite(dir),
		out = [];
	for (const file of readdirSync(dir, { recursive: true })) {
		if (file.startsWith('.git' + sep) || !/\.(x?html?|m?js|css|svg|xml|headers|py)$/.test(file)) continue;
		for (const [found] of readFileSync(join(dir, file), 'utf8').matchAll(name)) {
			const path = found.startsWith('/') ? found.slice(1) : normalize(join(dirname(file), found));
			if (all.has(path) && !existsSync(join(dir, path))) out.push([path, file]);
		}
	}
	return out;
}

if (process.argv[1] && realpathSync(process.argv[1]) === import.meta.filename) {
	const missing = missing_files(suite('wpt'));
	for (const path of new Set(missing.map(([p]) => p))) console.log(`${path}, named in ${missing.find(([p]) => p === path)[1]}`);
	console.log(`${new Set(missing.map(([p]) => p)).size} files are named and not fetched`);
	process.exitCode = missing.length ? 1 : 0;
}
