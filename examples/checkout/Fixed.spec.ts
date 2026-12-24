import { settles, spec } from 'svelte-tla';
import Fixed from './Fixed.svelte';

export default spec(Fixed, {
	// The server charges, or it charges and its answer is lost.
	props: { order: 'order 1', submit: settles({ ok: ['charged'], error: ['answer lost'] }) },
	ghost: { charged: [] },
	on: {
		'submit.ok': (g, _, order, amount) => charge(g, order, amount),
		'submit.error': (g, _, order, amount) => charge(g, order, amount)
	},
	invariants: {
		neverChargedTwice: ({ ghost }) => ghost.charged.length <= 1,
		thanksForWhatWasCharged: ({ state, ghost }) => state.status !== 'done' || ghost.charged[0].amount === state.paid
	}
});

/** The server charges for an order only once. */
function charge(ghost: any, order: string, amount: number) {
	if (!ghost.charged.some((c: any) => c.order === order)) ghost.charged.push({ order, amount });
}
