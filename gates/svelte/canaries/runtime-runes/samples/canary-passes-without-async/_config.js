import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	// One of Svelte's own samples, which it skips in async mode because the result is different there.
	mode: ['client'],
	test({ assert, target, logs }) {
		const button = target.querySelector('button');

		flushSync(() => button?.click());

		assert.htmlEqual(
			target.innerHTML,
			`
				<button>increment</button>
				<p>1/2</p>
				<p>1/2</p>
			`
		);

		assert.deepEqual(logs, [0, 0, 0, 0]);
	}
});
