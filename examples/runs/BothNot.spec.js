import { eventually, settles, spec } from 'svelte-tla';
import Both from './Both.svelte';

export default spec(Both, {
	props: { save: settles({ ok: [1] }) },
	temporal: { comes: eventually(({ state }) => state.first) },
	never: ['keys', 'unmounts', 'clicks', 'actsTwice', 'answersAtOnce']
});
