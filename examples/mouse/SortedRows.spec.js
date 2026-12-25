import { spec } from 'svelte-tla';
import SortedRows from './SortedRows.svelte';

// A row goes to another place in the same list. The mouse leaves it without moving.
export default spec(SortedRows, {
	never: ['keys', 'unmounts'],
	invariants: { leavesByMoving: ({ state }) => !(state.left && !state.moved) }
});
