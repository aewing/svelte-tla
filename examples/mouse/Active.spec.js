import { settles, spec } from 'svelte-tla';
import Active from './Active.svelte';

export default spec(Active, {
	props: { next: settles({ ok: ['now'] }) },
	invariants: { neverFound: ({ state }) => !state.found }
});
