import { leadsTo, spec } from 'svelte-tla';
import HotCard from './HotCard.svelte';

// After a click the browser always looks at the next frame, and the mouse leaves the card.
export default spec(HotCard, {
	never: ['keys', 'unmounts'],
	temporal: {
		cools: leadsTo(
			({ state }) => !state.shown && state.hot,
			({ state }) => !state.hot
		)
	}
});
