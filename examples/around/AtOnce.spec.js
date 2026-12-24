import { settles, spec } from 'svelte-tla';
import AtOnce from './AtOnce.svelte';

export default spec(AtOnce, {
	props: { send: settles({ ok: ['sent'] }) },
	invariants: { oneOfBoth: ({ state }) => !(state.sending && state.sent) },
	atMost: { send: 1 }
});
