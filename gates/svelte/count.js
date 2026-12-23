// Runs inside Svelte's own test runner. Counts how many checks each test makes, and adds the number to the report.
// Every chai and vitest assertion ends in Assertion.prototype.assert. Tests in a real page report their own count.
import { afterEach, beforeEach, chai } from 'vitest';

let checks = 0;
const real = chai.Assertion.prototype.assert;
chai.Assertion.prototype.assert = function (...args) { checks++; return real.apply(this, args); };
globalThis.__add_checks = (n) => { checks += n; };
beforeEach(() => { checks = 0; });
afterEach(({ task }) => { task.meta.checks = checks; });
