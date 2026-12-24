import { settles, spec } from 'svelte-tla';
import Search from './Search.svelte';

export default spec(Search, {
	props: { find: settles({ ok: ['found'] }) },

	// Somebody types "ab", one letter at a time, and may delete letters.
	types: ['ab'],

	// Keep track of the requests.
	ghost: { waiting: 0, lastAsked: '', lastAnswered: '' },
	on: {
		'find.called': (ghost, text) => {
			ghost.waiting += 1;
			ghost.lastAsked = text;
		},
		'find.ok': (ghost, answer, text) => {
			ghost.waiting -= 1;
			ghost.lastAnswered = text;
		}
	},

	invariants: {
		showsTheNewestSearch: ({ ghost }) =>
			ghost.waiting > 0 || ghost.lastAnswered === ghost.lastAsked
	},

	// At most two requests are open at once.
	atMost: { find: 2 }
});
