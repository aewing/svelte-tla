import { spec } from 'svelte-tla';
import Chosen from './Chosen.svelte';

export default spec(Chosen, { invariants: { hasPrice: ({ state }) => state.price > 0 } });
