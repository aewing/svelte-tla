import { spec } from 'svelte-tla';
import PulledCard from './PulledCard.svelte';

// The mouse only has to move on the card, and not to go anywhere else.
export default spec(PulledCard, { never: ['keys', 'unmounts'], invariants: { stays: ({ state }) => !state.pulled } });
