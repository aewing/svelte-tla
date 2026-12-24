import { spec } from 'svelte-tla';
import Away from './Away.svelte';

export default spec(Away, { never: ['keys'], invariants: { playing: ({ state }) => !state.paused } });
