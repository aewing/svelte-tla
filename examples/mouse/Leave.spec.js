import { spec } from 'svelte-tla';
import Leave from './Leave.svelte';

export default spec(Leave, {
	invariants: { neverFound: ({ state }) => !state.found }
});
