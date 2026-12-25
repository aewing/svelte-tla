import { spec } from 'svelte-tla';
import Measure from './Measure.svelte';

// What is refused is named, with the line that asks for it.
export default spec(Measure, {
	invariants: { neverNegative: ({ state }) => state.width >= 0 }
});
