import { test } from '../../test';

export default test({
	mode: ['client', 'hydrate'],
	async test({ assert, target, window }) {
		await target.querySelector('button')?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
		await Promise.resolve();
		assert.htmlEqual(target.innerHTML, '<button>1</button>');
	}
});
