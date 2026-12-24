import { settles, spec } from 'svelte-tla';
import Gap from './Gap.svelte';

export default spec(Gap, {
	props: { next: settles({ ok: ['mark', 'count'] }) },
	invariants: { nothing: () => true },
	never: ['unmounts', 'answersAtOnce', 'actsWhileCalled']
});
