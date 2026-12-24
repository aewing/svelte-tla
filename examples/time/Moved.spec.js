import { spec } from 'svelte-tla';
import Moved from './Moved.svelte';

export default spec(Moved, {
	never: ['keys', 'unmounts'],
	invariants: { neverOver: ({ state }) => state.said !== 'finished' }
});
