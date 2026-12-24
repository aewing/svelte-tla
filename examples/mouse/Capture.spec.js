import { settles, spec } from 'svelte-tla';
import Capture from './Capture.svelte';

export default spec(Capture, {
	props: { next: settles({ ok: ['now'] }) },
	invariants: { neverFound: ({ state }) => !state.found }
});
