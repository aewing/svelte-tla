import { spec } from 'svelte-tla';
import HoverCount from './HoverCount.svelte';

// The tooltip takes no leave of the mouse when it goes.
export default spec(HoverCount, {
	never: ['keys', 'hurries'],
	invariants: { atMostOne: ({ state }) => state.inside <= 1, notNegative: ({ state }) => state.inside >= 0 }
});
