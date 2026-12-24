import { spec } from 'svelte-tla';
import Taken from './Taken.svelte';

export default spec(Taken, {
	never: ['keys', 'unmounts'],
	invariants: { neverAfter: ({ state }) => state.boxed !== 'after' }
});
