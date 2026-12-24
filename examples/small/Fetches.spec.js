import { spec } from 'svelte-tla';
import Fetches from './Fetches.svelte';

export default spec(Fetches, { invariants: { short: ({ state }) => state.text.length < 5 } });
