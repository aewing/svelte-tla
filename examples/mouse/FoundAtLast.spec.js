import { leadsTo, spec, weak } from 'svelte-tla';
import FoundAtLast from './FoundAtLast.svelte';

// In the layout that this page has, the browser always finds the button.
export default spec(FoundAtLast, {
	never: ['keys', 'unmounts'],
	temporal: {
		found: leadsTo(
			({ state }) => !state.shown,
			({ state }) => state.entered
		)
	},
	fairness: [weak('timers')]
});
