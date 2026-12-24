import { any, returns, settles, spec } from 'svelte-tla';
import AfterGone from './AfterGone.svelte';

export default spec(AfterGone, {
	props: { user: any('ann', 'bob'), load: settles({ ok: ['done'] }), save: returns(true) },
	atMost: { load: 1 },
	never: ['keys'],
	ghost: { saved: 0 },
	on: { 'save.called': (ghost) => (ghost.saved += 1) },
	invariants: { neverSaved: ({ ghost }) => ghost.saved === 0 }
});
