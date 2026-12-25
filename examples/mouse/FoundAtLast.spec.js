import { leadsTo, spec, weak } from 'svelte-tla';
import FoundAtLast from './FoundAtLast.svelte';

// Chrome always finds the button here. That it does so in one window is no proof, so this is not verified.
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
