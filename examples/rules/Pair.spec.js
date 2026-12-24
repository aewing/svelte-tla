import { settles, spec } from 'svelte-tla';
import Pair from './Pair.svelte';

export default spec(Pair, {
	props: { save: settles({ ok: [1] }) },
	// It always makes two calls, so this leaves nothing.
	atMost: { save: 1 },
	invariants: { wrong: () => false },
	never: ['answersAtOnce']
});
