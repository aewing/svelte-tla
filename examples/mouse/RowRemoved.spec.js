import { spec } from 'svelte-tla';
import RowRemoved from './RowRemoved.svelte';

// The mouse never leaves a row that goes away. The next frame puts it on another row, and then the mistake is gone.
export default spec(RowRemoved, {
	never: ['keys'],
	invariants: { hotIsThere: ({ state }) => state.hot === null || state.rows.includes(state.hot) }
});
