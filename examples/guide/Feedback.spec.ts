import { settles, spec } from 'svelte-tla';
import Feedback from './Feedback.svelte';

export default spec(Feedback, {
	props: { send: settles({ ok: ['sent'] }) },

	// Somebody types one letter.
	types: ['a'],

	invariants: {
		neverLosesText: ({ state }) => state.open || state.text === ''
	},

	atMost: { send: 1 }
});
