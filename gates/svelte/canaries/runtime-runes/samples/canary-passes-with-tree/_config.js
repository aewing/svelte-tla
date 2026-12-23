import { test } from '../../test';

// Parsing HTML corrects the attribute's name. Building the elements one by one does not.
export default test({
	mode: ['client'],
	test({ assert, target }) {
		assert.equal(target.querySelector('svg')?.attributes[0].name, 'viewbox');
	}
});
