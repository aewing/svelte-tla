import { settles, spec } from 'svelte-tla';
import Late from './Late.svelte';

export default spec(Late, {
	props: { next: settles({ ok: ['mark', 'count', 'compare'] }) },
	invariants: { nothing: () => true },
	never: ['unmounts', 'answersAtOnce', 'actsWhileCalled']
});
