import { spec } from 'svelte-tla';
import FromSvelte from './FromSvelte.svelte';

export default spec(FromSvelte, {
	never: ['keys', 'unmounts', 'actsTwice'],
	invariants: { known: ({ state }) => typeof state.wide === 'boolean' && typeof state.sharp === 'boolean' }
});
