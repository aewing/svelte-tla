import { settles, spec } from 'svelte-tla';
import Typed from './Typed.svelte';

export default spec(Typed, { never: ["keys"],
	props: { find: settles({ ok: ['found'] }) },
	types: ['ab'],
	ghost: { found: '', wentBack: false },
	on: {
		'find.ok': (g, _, text) => {
			if (text === 'a' && g.found === 'ab') g.wentBack = true;
			g.found = text;
		}
	},
	invariants: { neverBack: ({ ghost }) => !ghost.wentBack },
	atMost: { find: 2 }
});
