import { spec, settles } from 'svelte-tla';
import Checkout from './Checkout.svelte';

export default spec(Checkout, {
	// The server may also charge and then its answer is lost. The page cannot tell that from being offline.
	props: { submit: settles({ ok: [true, false], error: ['offline', 'answer lost'] }) },

	// Variables that exist only here.
	ghost: { charged: 0 },
	on: {
		'submit.ok': (g, accepted) => {
			if (accepted) g.charged += 1;
		},
		'submit.error': (g, why) => {
			if (why === 'answer lost') g.charged += 1;
		}
	},

	invariants: {
		neverChargedTwice: ({ ghost }) => ghost.charged <= 1,
		totalMatches: ({ state }) => state.total === state.qty * 5
	}
});
