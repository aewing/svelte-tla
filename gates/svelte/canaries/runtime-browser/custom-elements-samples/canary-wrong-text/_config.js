import { test } from '../../assert';

export default test({
	async test({ assert, target }) {
		target.innerHTML = '<canary-element></canary-element>';
		await Promise.resolve();
		await Promise.resolve();
		assert.equal(target.querySelector('canary-element')?.shadowRoot?.textContent, 'other');
	}
});
