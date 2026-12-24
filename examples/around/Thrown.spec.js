import { settles, spec } from 'svelte-tla';
import Thrown from './Thrown.svelte';

export default spec(Thrown, {
	props: { save: settles({ ok: ['saved'], throws: ['no room'] }) },
	ghost: { open: 0 },
	on: {
		'save.called': (g) => g.open++,
		'save.ok': (g) => g.open--,
		'save.throws': (g) => g.open--
	},
	invariants: { busyOnlyWhileOpen: ({ ghost, state }) => !state.busy || ghost.open > 0 },
	atMost: { save: 1 }
});
