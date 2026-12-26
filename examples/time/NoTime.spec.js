import { spec } from 'svelte-tla';
import NoTime from './NoTime.svelte';

export default spec(NoTime, { never: ['keys', 'unmounts', 'actsTwice'], invariants: { quick: ({ state }) => !state.slow } });
