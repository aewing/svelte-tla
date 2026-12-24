import { any, returns, settles, spec } from 'svelte-tla';
import AnswerFirst from './AnswerFirst.svelte';

export default spec(AnswerFirst, {
	props: { user: any('ann', 'bob'), load: settles({ ok: ['done'] }), note: returns(true) },
	atMost: { load: 1 },
	never: ['unmounts', 'keys'],
	invariants: { neverLate: ({ state }) => !state.late }
});
