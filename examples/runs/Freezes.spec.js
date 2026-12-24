import { spec } from 'svelte-tla';
import Freezes from './Freezes.svelte';

export default spec(Freezes, {
	invariants: { neverDone: ({ state }) => !state.done },
	never: ['keys', 'unmounts']
});
