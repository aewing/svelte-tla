import { settles, spec } from 'svelte-tla';
import Checkout from './Checkout.svelte';

// The same as Checkout.spec.ts, but with no rule about charging. So nothing stops the search, and it visits every state.
export default spec(Checkout, {
	props: {
		submit: settles({
			ok: [true, false],
			error: ['offline', 'answer lost']
		})
	},
	ghost: { charged: 0 },
	on: {
		'submit.ok': (ghost, accepted) => {
			if (accepted) ghost.charged += 1;
		},
		'submit.error': (ghost, reason) => {
			if (reason === 'answer lost') ghost.charged += 1;
		}
	}
});
