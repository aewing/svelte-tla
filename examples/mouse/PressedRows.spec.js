import { spec } from 'svelte-tla';
import PressedRows from './PressedRows.svelte';

// The rows change places while the mouse button is down.
export default spec(PressedRows, {
	never: ['keys', 'unmounts'],
	invariants: { byMoving: ({ state }) => !(state.entered && !state.moved) }
});
