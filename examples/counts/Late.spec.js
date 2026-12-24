import { settles, spec } from 'svelte-tla';
import Late from './Late.svelte';

export default spec(Late, {
	props: { next: settles({ ok: ['a', 'b', 'compare'] }) },
	invariants: { nothing: () => true }
});
