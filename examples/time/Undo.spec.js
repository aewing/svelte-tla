import { spec } from 'svelte-tla';
import Undo from './Undo.svelte';

export default spec(Undo, { never: ['keys', 'unmounts', 'actsTwice'], invariants: { alone: ({ state }) => !state.wrong } });
