import { spec } from 'svelte-tla';
import PopsIn from './PopsIn.svelte';

export default spec(PopsIn, { never: ['keys', 'unmounts', 'actsTwice'], invariants: { never: ({ state }) => !state.deleted } });
