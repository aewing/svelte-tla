import { spec } from 'svelte-tla';
import Reopens from './Reopens.svelte';

// The browser tells what was around the tooltip that the mouse is on it, as soon as the tooltip leaves.
export default spec(Reopens, {
	never: ['keys', 'unmounts'],
	invariants: { opensForDismissed: ({ state }) => !(state.open && state.dismissed) }
});
