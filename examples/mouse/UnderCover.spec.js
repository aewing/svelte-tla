import { spec } from 'svelte-tla';
import UnderCover from './UnderCover.svelte';

// The mouse enters what was under the cover without a move.
export default spec(UnderCover, {
	never: ['keys', 'unmounts'],
	invariants: { movesFirst: ({ state }) => !(state.entered && !state.moved) }
});
