import { spec } from 'svelte-tla';
import Dropped from './Dropped.svelte';

export default spec(Dropped, {
	invariants: { neverFound: ({ state }) => !state.found }
});
