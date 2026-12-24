import { spec } from 'svelte-tla';
import Untold from './Untold.svelte';

export default spec(Untold, {
	never: ['keys', 'unmounts'],
	invariants: { fine: ({ state }) => !state.bad }
});
