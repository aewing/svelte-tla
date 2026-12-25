import { settles, spec } from 'svelte-tla';
import Fixed from './Fixed.svelte';

export default spec(Fixed, {
	// The same server as in Checkout.spec.ts. It can refuse the card, and it can charge and then lose its answer.
	props: { order: 'order 1', submit: settles({ ok: [true, false], error: ['offline', 'answer lost'] }) },
	ghost: { charged: [] },
	on: {
		'submit.ok': (g, accepted, order, amount) => accepted && charge(g, order, amount),
		'submit.error': (g, why, order, amount) => why === 'answer lost' && charge(g, order, amount)
	},
	invariants: {
		neverChargedTwice: ({ ghost }) => ghost.charged.length <= 1,
		thanksForWhatWasCharged: ({ state, ghost }) => state.status !== 'done' || ghost.charged[0]?.amount === state.paid
	}
});

/** The server charges for an order only once. */
function charge(ghost: any, order: string, amount: number) {
	if (!ghost.charged.some((c: any) => c.order === order)) ghost.charged.push({ order, amount });
}
