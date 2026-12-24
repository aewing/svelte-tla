import { spec } from 'svelte-tla';
import Room from './Room.svelte';

export default spec(Room, {
	invariants: { neverAll: ({ state }) => state.next < 5 },
	never: ['keys', 'unmounts']
});
