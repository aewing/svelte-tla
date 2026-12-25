import { spec } from 'svelte-tla';
import SkippedCard from './SkippedCard.svelte';

// The card has a box, but nothing of it is drawn any more.
export default spec(SkippedCard, {
	never: ['keys', 'unmounts'],
	invariants: { movesFirst: ({ state }) => !(state.entered && !state.moved) }
});
