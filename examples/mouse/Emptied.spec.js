import { spec } from 'svelte-tla';
import Emptied from './Emptied.svelte';

export default spec(Emptied, {
	never: ['keys', 'unmounts'],
	invariants: { fine: ({ state }) => !state.got }
});
