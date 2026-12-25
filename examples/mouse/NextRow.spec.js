import { spec } from 'svelte-tla';
import NextRow from './NextRow.svelte';

// The next row comes under the mouse, which does not move.
export default spec(NextRow, {
	never: ['keys', 'unmounts'],
	invariants: { movesFirst: ({ state }) => !(state.hot && state.moved !== state.hot && state.rows.length === 2) }
});
