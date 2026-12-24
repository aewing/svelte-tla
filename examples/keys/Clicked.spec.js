import { spec } from 'svelte-tla';
import Clicked from './Clicked.svelte';

export default spec(Clicked, { invariants: { neverTwice: ({ state }) => !state.twice } });
