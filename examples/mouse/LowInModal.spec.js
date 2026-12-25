import { spec } from 'svelte-tla';
import LowInModal from './LowInModal.svelte';

// The button is in the lower half of the window.
export default spec(LowInModal, {
	never: ['keys', 'unmounts'],
	invariants: { movesFirst: ({ state }) => !(state.entered && !state.moved) }
});
