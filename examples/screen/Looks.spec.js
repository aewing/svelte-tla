import { spec } from 'svelte-tla';
import Looks from './Looks.svelte';

export default spec(Looks, { never: ['keys', 'unmounts'], invariants: { once: ({ state }) => state.n < 2 } });
