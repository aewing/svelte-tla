import { spec } from 'svelte-tla';
import EarlyEnter from './EarlyEnter.svelte';

// Nobody does anything here. The browser looks by itself at what is under the mouse.
export default spec(EarlyEnter, {
	never: ['keys', 'unmounts', 'interrupts'],
	invariants: { waitsForTheFade: ({ state }) => !state.early }
});
