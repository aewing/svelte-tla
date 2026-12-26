import { spec } from 'svelte-tla';
import Seen from './Seen.svelte';

export default spec(Seen, {
	invariants: { neverFound: ({ state }) => !state.found },
	never: ['keys']
});
