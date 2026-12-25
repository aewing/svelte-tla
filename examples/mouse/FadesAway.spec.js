import { spec } from 'svelte-tla';
import FadesAway from './FadesAway.svelte';

// After the click nothing waits but the animation, which has to start by itself. At its end the mouse can go to what was below.
export default spec(FadesAway, { never: ['keys', 'unmounts'], invariants: { quiet: ({ state }) => !state.told } });
