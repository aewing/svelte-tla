import { settles, spec } from 'svelte-tla';
import Held from './Held.svelte';

export default spec(Held, {
	props: { next: settles({ ok: ['now'] }) },
	invariants: { neverHeld: ({ state }) => !state.found }
});
