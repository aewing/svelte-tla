import { spec } from 'svelte-tla';
import BesideItself from './BesideItself.svelte';

// A part of the button is in another place than the button.
export default spec(BesideItself, {
	never: ['keys', 'unmounts'],
	invariants: { movesFirst: ({ state }) => !(state.entered && !state.moved) }
});
