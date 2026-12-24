import { spec } from 'svelte-tla';
import Counter from './Counter.svelte';

export default spec(Counter, {
	invariants: { neverNegative: ({ state }) => state.count >= 0 }
});
