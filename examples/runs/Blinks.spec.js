import { always, eventually, spec, weak } from 'svelte-tla';
import Blinks from './Blinks.svelte';

export default spec(Blinks, {
	never: ['unmounts', 'keys', 'clicks'],
	temporal: {
		stays: eventually(always(({ state }) => state.on))
	},
	fairness: [weak('timers')]
});
