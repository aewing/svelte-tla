import { always, spec } from 'svelte-tla';
import Counts from './Counts.svelte';

export default spec(Counts, {
	temporal: { small: always(({ state }) => state.n < 2) },
	never: ['keys', 'unmounts']
});
