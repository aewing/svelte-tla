import { any, returns, settles, spec } from 'svelte-tla';
import Given from './Given.svelte';

// The result tells every value that was declared, also those that JSON has no form for.
export default spec(Given, {
	props: {
		title: any('', 'x'),
		load: settles({ error: [new TypeError('bad')], throws: ['boom'] }),
		save: returns({ n: 1n }, Symbol('x')),
		find: returns(new Error('no'))
	},
	atMost: { load: 1 },
	never: ['keys', 'changesProps', 'unmounts']
});
