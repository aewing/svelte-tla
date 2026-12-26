import { spec } from 'svelte-tla';
import Agree from './Agree.svelte';

export default spec(Agree, { invariants: { neverTold: ({ state }) => state.told === 0 } });
