import { settles, spec } from 'svelte-tla';
import Offset from './Offset.svelte';

export default spec(Offset, {
	props: { next: settles({ ok: ['mark', 'count'] }) },
	invariants: { nothing: () => true },
	never: ['unmounts', 'answersAtOnce', 'actsWhileCalled']
});
