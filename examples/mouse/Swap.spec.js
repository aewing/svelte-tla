import { settles, spec } from 'svelte-tla';
import Swap from './Swap.svelte';

export default spec(Swap, {
	props: { next: settles({ ok: ['now'] }) },
	invariants: { neverFound: ({ state }) => !state.found }
});
