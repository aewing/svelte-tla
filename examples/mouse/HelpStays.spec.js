import { spec } from 'svelte-tla';
import HelpStays from './HelpStays.svelte';

// The button goes, but the mouse is still on the group, so the help stays.
export default spec(HelpStays, {
	never: ['keys'],
	invariants: { helpNeedsButton: ({ state }) => !(state.open && !state.shown) }
});
