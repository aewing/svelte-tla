import { any, settles, spec } from 'svelte-tla';
import AnswerAndChange from './AnswerAndChange.svelte';

export default spec(AnswerAndChange, {
	props: { save: settles({ ok: [true] }), user: any('ann', 'bob') }, atMost: { save: 1 },
	invariants: { noted: ({ state }) => !state.wrong }
});
