import { spec } from 'svelte-tla';
import Under from './Under.svelte';

export default spec(Under, {
	invariants: { neverPaid: ({ state }) => !state.paid },
	never: ['keys', 'unmounts']
});
