import { spec } from 'svelte-tla';
import Slotted from './Slotted.svelte';

export default spec(Slotted, {
	never: ['keys', 'unmounts'],
	invariants: { fine: ({ state }) => !state.outer }
});
