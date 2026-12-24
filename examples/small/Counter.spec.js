import { spec } from 'svelte-tla';
import Counter from './Counter.svelte';

// Nothing is wrong here, and until the numbers inside Svelte are normalised nobody can say that it was shown.
export default spec(Counter, { invariants: { small: ({ state }) => state.n < 3 && state.twice === state.n * 2 } });
