import { spec } from 'svelte-tla';
import Turned from './Turned.svelte';

export default spec(Turned, { never: ['keys', 'unmounts', 'actsTwice'], invariants: { oneByOne: ({ state }) => !state.both } });
