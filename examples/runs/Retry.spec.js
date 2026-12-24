import { eventually, settles, spec, weak } from 'svelte-tla';
import Retry from './Retry.svelte';

export default spec(Retry, {
	props: { load: settles({ ok: ['a'], error: ['offline'] }) },
	never: ['unmounts', 'keys', 'clicks', 'actsTwice', 'answersAtOnce'],
	temporal: { comes: eventually(({ state }) => state.found !== null) },
	fairness: [weak('load')]
});
