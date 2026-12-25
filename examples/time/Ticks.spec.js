import { spec } from 'svelte-tla';
import Ticks from './Ticks.svelte';

export default spec(Ticks, { never: ['keys', 'unmounts', 'actsTwice'], invariants: { two: ({ state }) => !state.three } });
