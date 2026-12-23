// The parts of node:assert that Svelte's samples use.
import { assert } from 'vitest';

export const equal = assert.equal, strictEqual = assert.strictEqual, deepEqual = assert.deepEqual, deepStrictEqual = assert.deepStrictEqual, ok = assert.ok, throws = assert.throws;
export default assert;
