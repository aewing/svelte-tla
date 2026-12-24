import { settles, spec } from 'svelte-tla';
import Together from './Together.svelte';

export default spec(Together, {
	props: { load: settles({ ok: ['a'] }) }, atMost: { load: 2 },
	invariants: { oneAtATime: ({ state }) => !state.twice }
});
