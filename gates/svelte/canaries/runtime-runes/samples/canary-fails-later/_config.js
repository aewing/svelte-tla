import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client', 'hydrate'],
	async test({ assert, target }) {
		await tick();
		await new Promise((done) => setTimeout(done, 1));
		assert.htmlEqual(target.innerHTML, '<button>9</button>');
	}
});
