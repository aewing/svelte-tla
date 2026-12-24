import { eventually, settles, spec, weak } from 'svelte-tla';
import Asks from './Asks.svelte';

export default spec(Asks, {
	props: { load: settles({ ok: [1] }) },
	temporal: { ends: eventually(({ state }) => state.done) },
	fairness: [weak('load')],
	never: ['keys', 'unmounts', 'clicks']
});
