import { spec } from 'svelte-tla';
import LeavesAtOnce from './LeavesAtOnce.svelte';

// The card is gone as soon as the mouse is on it, so nobody can ask where it was.
export default spec(LeavesAtOnce, {
	never: ['keys', 'unmounts'],
	invariants: { movesFirst: ({ state }) => !(state.entered && !state.moved) }
});
