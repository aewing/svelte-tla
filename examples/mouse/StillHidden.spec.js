import { spec } from 'svelte-tla';
import StillHidden from './StillHidden.svelte';

export default spec(StillHidden, {
	never: ['keys', 'unmounts', 'actsTwice'],
	invariants: { focused: ({ state }) => !state.lost }
});
