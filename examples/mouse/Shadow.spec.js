import { settles, spec } from 'svelte-tla';
import Shadow from './Shadow.svelte';

export default spec(Shadow, {
	props: { next: settles({ ok: ['now'] }) },
	invariants: { neverFound: ({ state }) => !state.found }
});
