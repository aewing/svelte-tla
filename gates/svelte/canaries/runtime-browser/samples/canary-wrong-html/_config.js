import { test } from '../../assert';

export default test({
	// The harness for the server compares HTML only if a sample gives some.
	ssrHtml: '<button>1</button>',

	async test({ assert, target }) {
		await new Promise((done) => setTimeout(done, 1));
		assert.htmlEqual(target.innerHTML, '<button>1</button>');
	}
});
