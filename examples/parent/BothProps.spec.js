import { any, spec } from 'svelte-tla';
import BothProps from './BothProps.svelte';

export default spec(BothProps, {
	props: { page: any(1, 2), size: any(10, 20) },
	invariants: { neverSkipped: ({ state }) => !state.skipped }
});
