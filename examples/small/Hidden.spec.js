import { spec } from 'svelte-tla';
import Hidden from './Hidden.svelte';

export default spec(Hidden, { invariants: { plays: ({ state }) => !state.paused } });
