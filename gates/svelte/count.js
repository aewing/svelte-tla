// Runs inside Svelte's own test runner. Counts the checks that each test makes, and adds the number to the report.
// A check is counted once it has succeeded, so a check that fails is missing from the count even if its error is lost.
//   * Assertion.prototype.assert, in which chai's own assertions end. Some use it twice, like assert.throws.
//   * Vitest's matchers on `expect` that do not use it. They count once.
//   * The helpers of tests in a real page. Those report their own count.
// Helpers that only throw, like Svelte's ok(), are not counted.
import { afterEach, beforeEach, chai } from 'vitest';

let checks = 0;
const proto = chai.Assertion.prototype,
	real = proto.assert;
proto.assert = function (...args) {
	const result = real.apply(this, args);
	checks++;
	return result;
};
for (const name of Object.getOwnPropertyNames(proto)) {
	const matcher = Object.getOwnPropertyDescriptor(proto, name);
	if (!name.startsWith('to') || typeof matcher.value !== 'function') continue;
	Object.defineProperty(proto, name, {
		...matcher,
		value: function (...args) {
			const before = checks,
				result = matcher.value.apply(this, args);
			if (checks === before) checks++;
			return result;
		}
	});
}
globalThis.__add_checks = (n) => {
	checks += n;
};
beforeEach(() => {
	checks = 0;
});
afterEach(({ task }) => {
	task.meta.checks = checks;
});
