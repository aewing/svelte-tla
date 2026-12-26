import { spec } from 'svelte-tla';
import Chain from './Chain.svelte';

export default spec(Chain, { never: ['keys', 'unmounts', 'actsTwice'], invariants: { before: ({ state }) => !state.after } });
