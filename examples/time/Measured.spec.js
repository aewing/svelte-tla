import { spec } from 'svelte-tla';
import Measured from './Measured.svelte';

export default spec(Measured, { invariants: { neverSlow: ({ state }) => !state.slow } });
