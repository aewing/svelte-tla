import { spec } from 'svelte-tla';
import Dragged from './Dragged.svelte';

export default spec(Dragged, {
	props: { file: '/a.png' },
	never: ['keys'],
	invariants: { neverDragged: ({ state }) => !state.dragged }
});
