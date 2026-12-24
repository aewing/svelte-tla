import { spec } from 'svelte-tla';
import Popover from './Popover.svelte';

export default spec(Popover, {
	invariants: { neverPaid: ({ state }) => !state.paid },
	never: ['keys', 'unmounts']
});
