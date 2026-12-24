import { spec } from 'svelte-tla';
import Alone from './Alone.svelte';

export default spec(Alone, {
	invariants: { neverAll: ({ state }) => state.next < 4 },
	never: ['keys', 'unmounts']
});
