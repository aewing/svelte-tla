import { spec } from 'svelte-tla';
import Unfolds from './Unfolds.svelte';

// What is found under the card grows then, and covers the button.
export default spec(Unfolds, {
	never: ['keys', 'unmounts'],
	invariants: { movesFirst: ({ state }) => !(state.entered && !state.moved) }
});
