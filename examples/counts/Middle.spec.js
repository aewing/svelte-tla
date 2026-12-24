import { settles, spec } from 'svelte-tla';
import Middle from './Middle.svelte';

export default spec(Middle, {
	props: { next: settles({ ok: ['count', 'keep', 'first', 'compare'] }) },
	invariants: { nothing: () => true },
	never: ['unmounts', 'answersAtOnce', 'actsWhileCalled']
});
