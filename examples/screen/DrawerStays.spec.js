import { spec } from 'svelte-tla';
import DrawerStays from './DrawerStays.svelte';

export default spec(DrawerStays, {
	never: ['keys', 'unmounts'],
	invariants: { canClose: ({ state }) => !(state.open && state.wide) }
});
