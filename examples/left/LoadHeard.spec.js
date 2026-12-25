import { spec } from 'svelte-tla';
import LoadHeard from './LoadHeard.svelte';

export default spec(LoadHeard, { never: ['keys', 'unmounts'], invariants: { neverLate: ({ state }) => !state.late } });
