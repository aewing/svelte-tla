import { settles, spec } from 'svelte-tla';
import Checkout from './Checkout.svelte';

export default spec(Checkout, {
	// What the server may do. It can also charge the card
	// and then lose the connection before it answers.
	props: {
		submit: settles({
			ok: [true, false],
			error: ['offline', 'answer lost']
		})
	},

	// Count what was really charged.
	ghost: { charged: 0 },
	on: {
		'submit.ok': (ghost, accepted) => {
			if (accepted) ghost.charged += 1;
		},
		'submit.error': (ghost, reason) => {
			if (reason === 'answer lost') ghost.charged += 1;
		}
	},

	// What must always be true.
	invariants: {
		neverChargedTwice: ({ ghost }) => ghost.charged <= 1
	}
});
