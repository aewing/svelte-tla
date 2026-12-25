import { spec } from 'svelte-tla';
import FromStart from './FromStart.svelte';

export default spec(FromStart, { never: ['keys', 'unmounts', 'actsTwice'], invariants: { apart: ({ state }) => !state.wrong } });
