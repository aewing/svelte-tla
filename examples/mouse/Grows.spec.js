import { spec } from 'svelte-tla';
import Grows from './Grows.svelte';

// The card is larger while the mouse is on it, so it covers the button only then.
export default spec(Grows, {
	never: ['keys', 'unmounts'],
	invariants: { movesFirst: ({ state }) => !(state.entered && !state.moved) }
});
