import { spec } from 'svelte-tla';
import ClearThenGone from './ClearThenGone.svelte';

// The card is not visible first, and leaves the page later.
export default spec(ClearThenGone, {
	never: ['keys', 'unmounts'],
	invariants: { quiet: ({ state }) => !state.preview }
});
