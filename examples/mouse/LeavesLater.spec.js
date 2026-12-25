import { spec } from 'svelte-tla';
import LeavesLater from './LeavesLater.svelte';

export default spec(LeavesLater, {
	never: ['keys', 'unmounts', 'actsTwice'],
	invariants: { inTime: ({ state }) => !state.late }
});
