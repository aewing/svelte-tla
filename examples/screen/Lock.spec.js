import { spec } from 'svelte-tla';
import Lock from './Lock.svelte';

export default spec(Lock, { never: ['keys'], invariants: { known: ({ state }) => state.open !== undefined } });
