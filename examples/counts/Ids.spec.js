import { spec } from 'svelte-tla';
import Ids from './Ids.svelte';

export default spec(Ids, {
	invariants: { neverTwice: ({ state }) => !state.twice },
	never: ['keys']
});
