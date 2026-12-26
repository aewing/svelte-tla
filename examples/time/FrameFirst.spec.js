import { spec } from 'svelte-tla';
import FrameFirst from './FrameFirst.svelte';

export default spec(FrameFirst, {
	never: ['keys', 'unmounts', 'actsTwice'],
	invariants: { inOrder: ({ state }) => !state.surprised }
});
