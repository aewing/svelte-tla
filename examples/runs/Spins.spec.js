import { spec } from 'svelte-tla';
import Spins from './Spins.svelte';

export default spec(Spins, {
	invariants: { neverDone: ({ state }) => !state.done },
	never: ['keys', 'unmounts']
});
