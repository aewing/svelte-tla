// The search of the checkout for the first page: the drawing, what the script needs of each state, and what the check printed.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { path_to } from '../js/steps.js';
import { checkout, double_click, fixed, frames, loop, part, search } from '../../graph/draw.js';

const [command, ...printed] = readFileSync(join(import.meta.dirname, '../../outputs/Checkout.txt'), 'utf8')
	.trimEnd()
	.split('\n');
/** The states after each step that the check printed. The first ones are from before the page opened. */
const after = checkout.way.slice(3);
let step = 0;
const lines = printed.map((text) => {
	if (/^ +\d+\. /.test(text)) step++;
	else if (!/^ {5}/.test(text)) step = 0;
	return { text, kind: text.includes('✗') ? 'bad' : '', step, first: /^ +\d+\. /.test(text) };
});
/** Lines of one step belong together, because the step can be chosen. */
const groups = [];
for (const line of lines) {
	if (line.step && !line.first) groups.at(-1).lines.push(line.text);
	else groups.push({ kind: line.kind, state: line.step ? after[line.step - 1] : null, lines: [line.text] });
}

const { parent, by, told, page, pages, values, charged, gone, open, part: middle, way } = checkout;
export default {
	states: checkout.states,
	steps: checkout.steps,
	last: checkout.last,
	drawing: search(),
	command: command.slice(2),
	groups,
	fixed: fixed.states.toLocaleString('en'),
	fixed_steps: fixed.steps.toLocaleString('en'),
	/** The number of the first state in which the rule is broken, as people count. */
	broken: way.at(-1) + 1,
	frames,
	loop,
	test: part(
		double_click,
		`The same ${checkout.states} states. The ${double_click.length} that a test goes through which clicks Pay twice are lit.`,
		double_click
	),
	check: part(
		parent.map((_, i) => i),
		`All of the ${checkout.states} states are lit, and so is the way to the one in which the customer is charged twice.`,
		way
	),
	tested: double_click.length,
	path: path_to(checkout, way.at(-1)),
	opened: pages[page[way[2]]],
	end: { page: pages[page[way.at(-1)]], values: values[way.at(-1)], charged: charged[way.at(-1)] },
	// Nothing in it may end the script element that it is in.
	json: JSON.stringify({ parent, by, told, page, pages, values, charged, gone, open, part: middle, way }).replace(/</g, '\\u003c')
};
