import { spec } from 'svelte-tla';
import ShutDialog from './ShutDialog.svelte';

// The dialog stays in the page, and closes under the mouse.
export default spec(ShutDialog, {
	never: ['keys', 'unmounts'],
	invariants: { movesFirst: ({ state }) => !(state.entered && !state.moved) }
});
