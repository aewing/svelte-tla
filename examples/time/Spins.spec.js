import { spec } from 'svelte-tla';
import Spins from './Spins.svelte';

export default spec(Spins, {
	never: ['interrupts'],
	invariants: { neverClicked: ({ state }) => !state.clicked }
});
