import { settles, spec } from 'svelte-tla';
import Selected from './Selected.svelte';

export default spec(Selected, {
	props: { next: settles({ ok: ['now'] }) },
	invariants: { neverSelected: ({ state }) => !state.found }
});
