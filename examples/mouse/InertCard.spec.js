import { spec } from 'svelte-tla';
import InertCard from './InertCard.svelte';

// The same for a card that nobody can use any more.
export default spec(InertCard, {
	never: ['keys', 'unmounts'],
	invariants: { movesFirst: ({ state }) => !(state.entered && !state.moved) }
});
