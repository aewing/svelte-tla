// A reporter for Svelte's test runner. Its JSON report leaves out errors that happen outside of any test.
import { writeFileSync } from 'node:fs';

export default class {
	onTestRunEnd(modules, errors) {
		const outside = modules.flatMap((m) => m.errors()).concat(errors ?? []);
		writeFileSync(process.env.UNHANDLED, JSON.stringify(outside.map((e) => String(e.message ?? e).slice(0, 300))));
	}
}
