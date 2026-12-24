import { spec } from 'svelte-tla';
import Same from './Same.svelte';

export default spec(Same, {
	invariants: {
		// In the browser this one would change the page.
		few: ({ state }) => state.done.size < 3,
		// Whether it is the same object, not whether it looks the same.
		notDone: ({ state }) => !state.done.has(state.current)
	},
	never: ['keys', 'unmounts']
});
