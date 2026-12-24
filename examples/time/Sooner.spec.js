import { spec } from 'svelte-tla';
import Sooner from './Sooner.svelte';

export default spec(Sooner, {
	never: ['keys', 'unmounts', 'hurries'],
	invariants: { neverTwice: ({ state }) => !state.twice }
});
