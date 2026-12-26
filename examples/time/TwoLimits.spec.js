import { spec } from 'svelte-tla';
import TwoLimits from './TwoLimits.svelte';

export default spec(TwoLimits, { never: ['keys', 'unmounts', 'actsTwice'], invariants: { late: ({ state }) => !state.wrong } });
