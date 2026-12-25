import { spec } from 'svelte-tla';
import ClearAndTold from './ClearAndTold.svelte';

// The card is no longer visible, and the text that changes with it makes the browser look.
export default spec(ClearAndTold, {
	never: ['keys', 'unmounts'],
	invariants: { quiet: ({ state }) => !state.preview }
});
