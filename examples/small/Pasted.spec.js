import { spec } from 'svelte-tla';
import Pasted from './Pasted.svelte';

export default spec(Pasted, { invariants: { neverPasted: ({ state }) => !state.pasted } });
