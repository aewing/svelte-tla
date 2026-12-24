import { leadsTo, settles, spec, weak } from 'svelte-tla';
import SaveNote from './SaveNote.svelte';

export default spec(SaveNote, {
	props: { save: settles({ ok: ['saved'], error: ['offline'] }) },

	temporal: {
		savingEnds: leadsTo(
			({ state }) => state.saving,
			({ state }) => !state.saving
		)
	},

	// Every call of save is answered at some time.
	fairness: [weak('save')]
});
