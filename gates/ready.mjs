// Says whether a commit may be pushed: node gates/ready.mjs [--hook]
// It takes the commit as it is in git, without anything that is only in the working tree, builds the engine from it and runs all
// that this machine can run. GitHub only confirms that on other machines. A commit that passes is noted in .git/ready. With --hook
// it installs a hook that refuses to push a commit that is not noted there.
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = join(import.meta.dirname, '..'),
	git = (...list) => execFileSync('git', ['-C', root, ...list], { encoding: 'utf8' }).trim(),
	notes = resolve(root, git('rev-parse', '--git-common-dir'));

if (process.argv.includes('--hook')) {
	const hook = join(notes, 'hooks/pre-push');
	writeFileSync(
		hook,
		`#!/bin/sh
while read -r _ commit _ _; do
	case "$commit" in *[!0]*) ;; *) continue ;; esac
	grep -qx "$commit" "$(git rev-parse --git-common-dir)/ready" 2>/dev/null && continue
	echo "$commit has not passed: node gates/ready.mjs" >&2
	exit 1
done
`
	);
	chmodSync(hook, 0o755);
	console.log(`installed ${hook}`);
	process.exit();
}

const commit = git('rev-parse', 'HEAD'),
	tool = (name) => execFileSync(process.execPath, [join(root, 'toolchain/get.mjs'), name], { encoding: 'utf8' }).trim(),
	place = mkdtempSync(join(tmpdir(), 'ready-')),
	tree = join(place, 'tree'),
	install = ['ci', '--ignore-scripts', '--no-audit', '--no-fund'],
	env = { ...process.env, CHROME: join(tool('chrome'), 'chrome-linux64/chrome'), SVELTE_TLA_ENGINE: join(tree, 'engine/engine') };
let wrong = 0;
function run(name, folder, command, list, more = {}) {
	const began = Date.now(),
		{ status, stdout, stderr } = spawnSync(command, list, {
			cwd: join(tree, folder),
			env: { ...env, ...more },
			encoding: 'utf8',
			maxBuffer: 1 << 30
		}),
		time = `${Math.round((Date.now() - began) / 1000)} s`;
	console.log(`${status === 0 ? 'right' : 'WRONG'}  ${name}, ${time}`);
	if (status === 0) return true;
	wrong++;
	console.log(`${stdout}${stderr}`.trim().split('\n').slice(-40).join('\n'));
	return false;
}
const gate = (name, list, more) => run(name, '.', process.execPath, list, more);
try {
	git('worktree', 'add', '--detach', tree, commit);
	const built =
		['front', 'front/harness', 'examples', 'toolchain/format'].every((d) => run(`install ${d}`, d, 'npm', install)) &&
		run('build the engine', 'engine', join(tool('blood'), 'blood'), ['build', '--release']);
	if (built) {
		run('format', 'toolchain/format', 'npm', ['run', 'check']);
		gate('the gates fail for unbuilt parts', ['gates/selftest.mjs']);
		gate('the record is what Chrome says', ['gates/same/run.mjs', '--engine', 'chrome']);
		gate('the engine says what Chrome says', ['gates/same/run.mjs']);
		gate('the same from a copy of the memory', ['gates/same/run.mjs'], { TWICE: '1' });
		gate('the same with each state written down', ['gates/same/run.mjs'], { STATES: '1' });
		gate('random programs', ['gates/random/run.mjs', '--count', '5000']);
		gate('whole runs are judged as TLC does', ['gates/temporal/run.mjs', '--tlc', '40']);
		gate('searches find what is wrong', ['gates/check/run.mjs']);
		gate("Svelte's own tests", ['gates/run.mjs', '10']);
	}
} finally {
	spawnSync('git', ['-C', root, 'worktree', 'remove', '--force', tree]);
	rmSync(place, { recursive: true, force: true });
}
if (wrong === 0) appendFileSync(join(notes, 'ready'), `${commit}\n`);
console.log(wrong ? `${commit} is not ready: ${wrong} wrong` : `${commit} is ready`);
process.exit(wrong ? 1 : 0);
