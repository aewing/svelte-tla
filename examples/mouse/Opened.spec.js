import { spec } from 'svelte-tla';
import Opened from './Opened.svelte';

export default spec(Opened, {
	invariants: { neverPaid: ({ state }) => !state.paid },
	never: ['keys', 'unmounts']
});
