import { spec } from 'svelte-tla';
import Within from './Within.svelte';

export default spec(Within, {
	invariants: { neverPaid: ({ state }) => !state.paid },
	never: ['keys', 'unmounts']
});
