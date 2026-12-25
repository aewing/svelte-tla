import { spec } from 'svelte-tla';
import StepsFirst from './StepsFirst.svelte';

export default spec(StepsFirst, {
	invariants: { neverEarly: ({ state }) => !state.early },
	never: ['keys']
});
