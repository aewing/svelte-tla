import { spec } from 'svelte-tla';
import EndOfFade from './EndOfFade.svelte';

export default spec(EndOfFade, { never: ['keys', 'unmounts'], invariants: { stays: ({ state }) => !state.ended } });
