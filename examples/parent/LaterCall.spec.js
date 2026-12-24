import { settles, spec } from 'svelte-tla';
import LaterCall from './LaterCall.svelte';

export default spec(LaterCall, {
	props: { load: settles({ ok: ['a'] }), save: settles({ ok: [true] }) }, atMost: { save: 1 },
	invariants: { busyWhileSaving: ({ state }) => !state.wrong }
});
