import { eventually, settles, spec, weak } from 'svelte-tla';
import Pair from './Pair.svelte';

export default spec(Pair, {
	// Nobody can promise an answer that is not there.
	props: { save: settles({ ok: [] }) },
	temporal: { comes: eventually(({ state }) => state.a) },
	fairness: [weak('save')]
});
