import { spec } from 'svelte-tla';
import Drawer from './Drawer.svelte';

export default spec(Drawer, {
	never: ['keys', 'unmounts'],
	invariants: { canClose: ({ state }) => !(state.open && state.wide) }
});
