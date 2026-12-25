import { spec } from 'svelte-tla';
import SpaceHeld from './SpaceHeld.svelte';

// The click only comes when the key comes up. The rule is broken in between.
export default spec(SpaceHeld, { invariants: { doneOnceDown: ({ state }) => !state.down || state.done } });
