import { leadsTo, settles, spec, weak } from 'svelte-tla';
import Stuck from './Stuck.svelte';

export default spec(Stuck, {
	props: { save: settles({ ok: [1], error: ['offline'] }) },
	never: ['unmounts', 'keys'],
	temporal: { busyEnds: leadsTo(({ state }) => state.busy, ({ state }) => !state.busy) },
	fairness: [weak('save')]
});
