import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client', 'hydrate'],
	test({ assert, target }) {
		flushSync(() => target.querySelector('button')?.click());
		assert.htmlEqual(target.innerHTML, '<button>1</button>');
	}
});
