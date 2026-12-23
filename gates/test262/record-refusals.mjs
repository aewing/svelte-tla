// Rewrites refusals.json. A test is allowed to be refused for running a string as code only if V8 passes it, and stops
// passing it once V8 is told not to do that.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { suite } from '../../toolchain/get.mjs';
import { engines } from '../engines.mjs';
import { list } from './list.mjs';

const dir = suite('test262'), folders = ['language', 'built-ins', 'annexB'], runs = [], counts = {};
for (const folder of folders) { const found = list(dir, [folder], false).runs; counts[folder] = found.length; runs.push(...found); }
const source = (r) => readFileSync(join(dir, 'test', r.path), 'utf8').replace(/\/\*---[\s\S]*?---\*\//, '').replace(/^\s*\/\/.*$/gm, '');
const open = runs.filter((r) => !r.refusals.some((n) => n !== 'eval'));
const strings = open.filter((r) => /eval|Function|constructor/i.test(source(r) + r.includes.join()));
const [normal, without] = [await engines.v8(dir, strings), await engines.v8(dir, strings, { no_eval: true })];
const passes = (m, r) => m.get(r.id) === 'pass';
const needs = strings.filter((r) => !passes(without, r) && (passes(normal, r) || /\beval\b|evalScript/.test(source(r)))).map((r) => r.id).sort();
const hidden = open.filter((r) => /\bSharedArrayBuffer\b|\bAtomics\b|\$262\.agent/.test(source(r)));
if (hidden.length) throw new Error(`uses shared memory without declaring it: ${hidden[0].id}`);
writeFileSync(join(import.meta.dirname, 'refusals.json'), JSON.stringify({ runs: counts, refusals: { eval: needs } }, null, '\t') + '\n');
console.log(counts, `${strings.length} looked at, ${needs.length} run a string as code`);
