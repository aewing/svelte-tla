import { always, spec } from 'svelte-tla';
import Counts from './Counts.svelte';

export default spec(Counts, {
	// "always" takes one condition. The second one must not be dropped.
	temporal: {
		two: always(
			({ state }) => state.n >= 0,
			({ state }) => state.n < 2
		)
	}
});
