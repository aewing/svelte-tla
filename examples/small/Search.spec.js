import { spec, settles } from 'svelte-tla';
import Search from './Search.svelte';

export default spec(Search, {
	props: { find: settles({ ok: ['found'] }) },
	ghost: { waiting: 0 },
	on: {
		'find.called': (g) => {
			g.waiting += 1;
		},
		'find.ok': (g) => {
			g.waiting -= 1;
		}
	},
	invariants: {
		showsWhatWasAsked: ({ state, ghost }) => ghost.waiting > 0 || state.shown === state.query
	}
});
