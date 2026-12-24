import { any, returns, spec } from 'svelte-tla';
import InScript from './InScript.svelte';

export default spec(InScript, {
	props: { user: any('ann', 'bob'), note: returns(true) },
	invariants: { neverChanged: ({ state }) => !state.changed }
});
