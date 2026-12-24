import { settles, spec } from 'svelte-tla';
import Status from './Status.svelte';

export default spec(Status, {
	props: { send: settles({ ok: ['sent'], error: ['offline'] }) },

	steps: {
		sentStaysSent: (before, after) =>
			before.state.status !== 'sent' || after.state.status === 'sent'
	},

	atMost: { send: 2 }
});
