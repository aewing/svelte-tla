import { settles, spec } from 'svelte-tla';
import SearchFixed from './SearchFixed.svelte';

export default spec(SearchFixed, {
	props: { find: settles({ ok: ['found'] }) },

	// Somebody types "ab", one letter at a time, and may delete letters.
	types: ['ab'],

	// Count the requests that have no answer yet.
	ghost: { waiting: 0 },
	on: {
		'find.called': (ghost) => {
			ghost.waiting += 1;
		},
		'find.ok': (ghost) => {
			ghost.waiting -= 1;
		}
	},

	invariants: {
		showsWhatWasTyped: ({ state, ghost }) =>
			ghost.waiting > 0 || state.resultFor === state.text
	},

	// At most two requests are open at once.
	atMost: { find: 2 }
});
