import { always, eventually, settles, spec, weak } from 'svelte-tla';
import Both from './Both.svelte';

export default spec(Both, {
	props: { save: settles({ ok: [1] }) },
	// The other call goes on for ever, whatever became of the first.
	temporal: { rests: eventually(always(({ state }) => state.n === 1)) },
	fairness: [weak('save')],
	never: ['keys', 'unmounts', 'clicks', 'actsTwice', 'answersAtOnce']
});
