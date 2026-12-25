import { spec } from 'svelte-tla';
import HiddenCard from './HiddenCard.svelte';

// The card stays in the page and is not shown any more.
export default spec(HiddenCard, {
	never: ['keys', 'unmounts'],
	invariants: { movesFirst: ({ state }) => !(state.entered && !state.moved) }
});
