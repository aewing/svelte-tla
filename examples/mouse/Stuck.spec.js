import { spec } from 'svelte-tla';
import Stuck from './Stuck.svelte';

export default spec(Stuck, {
	never: ['keys', 'unmounts'],
	invariants: { neverStuck: ({ state }) => !state.stuck }
});
