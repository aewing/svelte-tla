import { spec } from 'svelte-tla';
import Layers from './Layers.svelte';

export default spec(Layers, { never: ['keys', 'unmounts', 'actsTwice'], invariants: { never: ({ state }) => state.n < 1 } });
