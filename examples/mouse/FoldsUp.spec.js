import { spec } from 'svelte-tla';
import FoldsUp from './FoldsUp.svelte';

export default spec(FoldsUp, { never: ['keys', 'unmounts', 'actsTwice'], invariants: { inTime: ({ state }) => !state.late } });
