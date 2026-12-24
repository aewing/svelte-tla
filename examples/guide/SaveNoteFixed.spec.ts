import { settles, spec } from 'svelte-tla';
import SaveNoteFixed from './SaveNoteFixed.svelte';

export default spec(SaveNoteFixed, {
	// save() may work or fail, at any time.
	props: { save: settles({ ok: ['saved'], error: ['offline'] }) },

	invariants: {
		canTryAgainAfterAnError: ({ state }) => !(state.saving && state.error !== '')
	}
});
