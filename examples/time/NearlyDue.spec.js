import { spec } from 'svelte-tla';
import NearlyDue from './NearlyDue.svelte';

export default spec(NearlyDue, {
	never: ['keys', 'unmounts', 'actsTwice'],
	invariants: { ready: ({ state }) => !state.tooSoon }
});
