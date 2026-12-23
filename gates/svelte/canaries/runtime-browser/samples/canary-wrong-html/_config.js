import { test } from '../../assert';

export default test({
	async test({ assert, target }) {
		await new Promise((done) => setTimeout(done, 1));
		assert.htmlEqual(target.innerHTML, '<button>1</button>');
	}
});
