import { settles, spec } from 'svelte-tla';
import Shortcut from './Shortcut.svelte';

export default spec(Shortcut, {
	props: { save: settles({ ok: ['saved'] }) },
	invariants: { openWhileSaving: ({ state }) => state.open || !state.saving },
	atMost: { save: 1 }
});
