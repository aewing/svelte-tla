import { spec } from 'svelte-tla';
import Loses from './Loses.svelte';

export default spec(Loses, {
	invariants: { neverPaid: ({ state }) => !state.paid },
	never: ['keys', 'unmounts']
});
