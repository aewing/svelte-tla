import { settles, spec } from 'svelte-tla';
import Chained from './Chained.svelte';

export default spec(Chained, {
	props: { save: settles({ ok: [1] }) },
	steps: { slow: (before, after) => after.state.n - before.state.n < 2 },
	// The second call is answered in the task that made it, although the parent does only one thing in a task.
	never: ['keys', 'unmounts', 'clicks', 'actsTwice']
});
