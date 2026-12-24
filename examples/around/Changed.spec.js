import { any, settles, spec } from 'svelte-tla';
import Changed from './Changed.svelte';

export default spec(Changed, {
	props: { user: any('ann', 'bob'), find: settles({ ok: ['Ann'] }) },
	ghost: { asked: '' },
	on: { 'find.called': (g, user) => (g.asked = user) },
	invariants: { rightName: ({ ghost, state }) => state.shown === '' || state.shown === `${ghost.asked}: Ann` },
	atMost: { find: 1 }
});
