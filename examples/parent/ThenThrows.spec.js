import { any, settles, spec } from 'svelte-tla';
import ThenThrows from './ThenThrows.svelte';

export default spec(ThenThrows, {
	props: { save: settles({ ok: [true], throws: ['no room'] }), version: any(1, 2) }, atMost: { save: 1 },
	invariants: { sameVersion: ({ state }) => !state.wrong }
});
