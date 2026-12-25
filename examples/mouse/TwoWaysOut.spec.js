import { spec } from 'svelte-tla';
import TwoWaysOut from './TwoWaysOut.svelte';

// The page is the same after a click and after the timer, but the browser tells the group of the mouse in another way.
export default spec(TwoWaysOut, {
	never: ['keys', 'unmounts'],
	invariants: {
		movesFirst: ({ state }) => !(state.entered && !state.moved),
		notHeld: ({ state }) => !(state.held && !state.pm)
	}
});
