import { spec } from 'svelte-tla';
import LastSecond from './LastSecond.svelte';

export default spec(LastSecond, { never: ['keys', 'unmounts', 'actsTwice'], invariants: { seen: ({ state }) => !state.missed } });
