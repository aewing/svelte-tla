import { spec } from 'svelte-tla';
import SmallUnder from './SmallUnder.svelte';

// A small button under something that covers the whole page.
export default spec(SmallUnder, {
	never: ['keys', 'unmounts'],
	invariants: { movesFirst: ({ state }) => !(state.entered && !state.moved) }
});
