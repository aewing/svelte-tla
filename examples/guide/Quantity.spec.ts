import { any, spec } from 'svelte-tla';
import Quantity from './Quantity.svelte';

export default spec(Quantity, {
	// Starts at 3 or 1. The parent may switch between them at any time.
	props: { max: any(3, 1) },

	invariants: {
		withinStock: ({ state }) => state.quantity <= state.max
	}
});
