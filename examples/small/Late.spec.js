import { spec, settles } from 'svelte-tla';
import Late from './Late.svelte';

// The timer has to run while the call is still open.
export default spec(Late, {
	props: { save: settles({ ok: ['saved'] }) },
	invariants: { goneOnlyAfterSaving: ({ state }) => !state.gone || state.saved }
});
