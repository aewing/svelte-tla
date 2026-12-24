import { settles, spec } from 'svelte-tla';
import Handle from './Handle.svelte';

export default spec(Handle, {
	never: ['keys', 'unmounts', 'actsTwice', 'answersAtOnce'],
	props: { next: settles({ ok: ['now'] }) },
	invariants: { neverFound: ({ state }) => !state.found }
});
