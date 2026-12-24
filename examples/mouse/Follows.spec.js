import { spec } from 'svelte-tla';
import Follows from './Follows.svelte';

export default spec(Follows, {
	never: ['keys', 'unmounts'],
	invariants: { fine: ({ state }) => state.clicked === '' }
});
