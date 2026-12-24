import { settles, spec } from 'svelte-tla';
import Finished from './Finished.svelte';

export default spec(Finished, {
	props: { save: settles({ ok: [1], error: ['offline'] }) },
	atMost: { save: 2 },
	never: ['unmounts', 'keys'],
	steps: { doneStays: (before, after) => before.state.status !== 'done' || after.state.status === 'done' }
});
