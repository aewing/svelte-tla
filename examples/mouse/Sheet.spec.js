import { spec } from 'svelte-tla';
import Sheet from './Sheet.svelte';

export default spec(Sheet, {
	invariants: { neverPaid: ({ state }) => !state.paid },
	never: ['keys', 'unmounts']
});
