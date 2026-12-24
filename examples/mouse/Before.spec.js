import { spec } from 'svelte-tla';
import Before from './Before.svelte';

export default spec(Before, { invariants: { neverClicked: ({ state }) => !state.clicked } });
