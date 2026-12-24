import { settles, spec } from 'svelte-tla';
import Active from './Active.svelte';

export default spec(Active, {
	props: { save: settles({ ok: [true] }) },
	never: ['keys', 'unmounts'],
	invariants: { neverRefused: ({ state }) => !state.refused }
});
