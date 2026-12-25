import { spec } from 'svelte-tla';
import ClearCard from './ClearCard.svelte';

// The browser only sees at the next press that the mouse is on something else.
export default spec(ClearCard, {
	never: ['keys', 'unmounts'],
	invariants: { movesFirst: ({ state }) => !(state.entered && !state.moved) }
});
