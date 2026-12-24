import { leadsTo, settles, spec, weak } from 'svelte-tla';
import AsksLater from './AsksLater.svelte';

export default spec(AsksLater, {
	props: { save: settles({ ok: [1] }) },
	temporal: {
		ends: leadsTo(
			({ state }) => state.busy,
			({ state }) => !state.busy
		)
	},
	fairness: [weak('save')],
	never: ['keys', 'unmounts']
});
