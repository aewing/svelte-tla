import { spec } from 'svelte-tla';
import Measured from './Measured.svelte';

// Here Svelte asks, for the component.
export default spec(Measured, {
	invariants: { neverNegative: ({ state }) => state.width >= 0 }
});
