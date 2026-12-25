import { spec } from 'svelte-tla';
import FadesOut from './FadesOut.svelte';

export default spec(FadesOut, { never: ['keys', 'unmounts', 'actsTwice'], invariants: { inTime: ({ state }) => !state.late } });
