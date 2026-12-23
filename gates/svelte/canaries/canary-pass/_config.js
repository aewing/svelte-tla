import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	html: '<button>0</button>',
	test({ assert, target }) {
		flushSync(() => target.querySelector('button')?.click());
		assert.htmlEqual(target.innerHTML, '<button>2</button>');
	}
});
