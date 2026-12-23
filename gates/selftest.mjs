// Checks the gates themselves: node gates/selftest.mjs
// A gate is only worth something if it fails for an engine that is missing, lies, or refuses what it should run.
import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { items } from './items.mjs';
import { canaries, judge, metadata } from './test262/list.mjs';

const run = (args, env = {}) => spawnSync(process.execPath, [join(import.meta.dirname, 'run.mjs'), ...args], { encoding: 'utf8', env: { ...process.env, ...env } });
const honest = () => new Map(canaries.map((c) => [c.id, c.want === 'pass' ? 'pass' : 'fail: yes']));
const one = { id: 'a#strict', refusals: ['eval'] };

test('the plan has 25 items, numbered in order', () => {
	assert.deepEqual(items.map((i) => i.id), Array.from({ length: 25 }, (_, i) => i + 1));
});

test('a result other than a pass or an allowed refusal is a problem', () => {
	const verdict = (result) => { const r = honest(); if (result !== undefined) r.set(one.id, result); return judge([one], r).bad.length; };
	assert.equal(verdict('pass'), 0);
	assert.equal(verdict('refused: eval'), 0);
	for (const result of ['refused: Temporal', 'refused: ', 'refused', 'PASS', 'pass ', '', 'fail: no', undefined]) assert.equal(verdict(result), 1, String(result));
});

test('every canary catches an engine that gets it wrong', () => {
	assert.equal(judge([], honest()).bad.length, 0);
	for (const c of canaries) {
		const r = honest();
		r.set(c.id, c.want === 'pass' ? 'fail: no' : 'pass');
		assert.deepEqual(judge([], r).bad.map(([id]) => id), [c.id]);
		r.delete(c.id);
		assert.deepEqual(judge([], r).bad.map(([id]) => id), [c.id]);
	}
});

test('test262 headers are read in every shape they come in', () => {
	const head = (body) => metadata(`/*---\n${body}\n---*/\n`, 'x');
	assert.deepEqual(head('flags: [async, module]\nincludes: [a.js]').flags, ['async', 'module']);
	assert.deepEqual(head('includes:\n  - a.js\n  - b.js\nfeatures: [x]').includes, ['a.js', 'b.js']);
	assert.deepEqual(head('negative:\n  phase: parse\n  type: SyntaxError').negative, { phase: 'parse', type: 'SyntaxError' });
	assert.equal(head('description: none').negative, null);
	assert.throws(() => metadata('var x;', 'x'));
});

const dir = mkdtempSync(join(tmpdir(), 'gate-'));
test.after(() => rmSync(dir, { recursive: true }));
const fake = (name, body) => { const file = join(dir, name); writeFileSync(file, `#!/bin/sh\n${body}\n`, { mode: 0o755 }); return file; };

test('no gate passes while the parts it tests are missing', () => {
	const r = run([], { SVELTE_TLA_ENGINE: join(dir, 'missing') });
	assert.equal(r.status, 1);
	assert.match(r.stdout, /^0 of 25 gates pass/m);
});

test('no engine gate passes with a program that does nothing, stops halfway, or gives one answer', () => {
	for (const [name, body] of [['silent', 'cat > /dev/null'], ['crash', 'exit 3'], ['garbage', 'cat > /dev/null; echo hello']]) {
		const r = run(['4', '5', '--part', '7/400'], { SVELTE_TLA_ENGINE: fake(name, body) });
		assert.equal(r.status, 1, name);
		assert.match(r.stdout, /^0 of 2 gates pass/m, name);
	}
	for (const engine of ['always-pass', 'always-fail', 'always-refuse']) {
		const r = run(['4', '5', '--part', '7/400', '--engine', engine]);
		assert.equal(r.status, 1, engine);
		assert.match(r.stdout, /^0 of 2 gates pass/m, engine);
	}
});

test('the committed engine, when built, is not taken for a working one', { skip: !process.env.SVELTE_TLA_ENGINE && 'set SVELTE_TLA_ENGINE' }, () => {
	const r = run(['4', '5', '--part', '7/400']);
	assert.equal(r.status, 1);
	assert.match(r.stdout, /the engine stopped with 3: not built yet: test262/);
});
