import { settles, spec } from 'svelte-tla';
import Held from './Held.svelte';

export default spec(Held, {
	leaves: ['a listener for mousedown on the window', 'a listener for mouseup on the window'],
	props: { next: settles({ ok: ['now'] }) },
	invariants: { neverHeld: ({ state }) => !state.found }
});
