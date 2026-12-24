import { spec } from 'svelte-tla';
import Clocks from './Clocks.svelte';

export default spec(Clocks, {
	never: ['keys', 'unmounts'],
	invariants: { fine: ({ state }) => !state.bad }
});
