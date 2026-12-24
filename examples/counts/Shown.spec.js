import { settles, spec } from 'svelte-tla';
import Shown from './Shown.svelte';

export default spec(Shown, {
	props: { next: settles({ ok: ['count'] }) },
	invariants: { nothing: () => true },
	never: ['unmounts', 'answersAtOnce', 'actsWhileCalled']
});
