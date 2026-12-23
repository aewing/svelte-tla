// Rewrites v8-known.json from lists written by "run.mjs 4 5 --engine v8 --list FILE" with the old file removed.
// Each difference is filed under a known cause, or else under the feature its test declares.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { suite } from '../../toolchain/get.mjs';
import { metadata } from './list.mjs';

const dir = suite('test262'), groups = {};
const quirk = /scope|global|descriptor|declaration preceding|Cannot prevent extensions|innerX/i;
for (const line of process.argv.slice(2).flatMap((f) => readFileSync(f, 'utf8').split('\n').filter(Boolean))) {
	const [id, why] = line.split('\t'), path = id.split('#')[0];
	if (!path.endsWith('.js')) throw new Error(`cannot record ${line}`);
	const features = metadata(readFileSync(join(dir, 'test', path), 'utf8'), path).features;
	const reason = features.includes('tail-call-optimization') ? 'V8 has no tail calls'
		: quirk.test(why) ? 'global object of a Node vm context' : `V8 answers differently${features.length ? `: ${features.at(-1)}` : ''}`;
	(groups[reason] ??= []).push(id);
}
writeFileSync(join(import.meta.dirname, 'v8-known.json'), JSON.stringify(Object.fromEntries(Object.entries(groups).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, v.sort()])), null, '\t') + '\n');
for (const [k, v] of Object.entries(groups).sort((a, b) => b[1].length - a[1].length)) console.log(String(v.length).padStart(5), k);
