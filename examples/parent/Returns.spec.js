import { any, returns, spec } from 'svelte-tla';
import Returns from './Returns.svelte';

export default spec(Returns, {
	props: { allowed: returns(true), user: any('ann', 'bob') },
	invariants: { sameUser: ({ state }) => !state.wrong }
});
