// The work items and what is known of each, from the files that the gates themselves use.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { items } from '../../../gates/items.mjs';

const done = JSON.parse(readFileSync(join(import.meta.dirname, '../../../gates/done.json'), 'utf8'));
const unknown = done.filter((id) => !items.some((item) => String(item.id) === String(id)));
if (unknown.length) throw new Error(`gates/done.json names items that do not exist: ${unknown}`);

export default items.map(({ id, title, gates = [], missing }) => ({
	id,
	title,
	done: done.map(String).includes(String(id)),
	gate: gates.length > 0,
	missing: gates.length ? missing : []
}));
