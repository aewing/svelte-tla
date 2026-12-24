import { spec } from 'svelte-tla';
import OnWindow from './OnWindow.svelte';

export default spec(OnWindow, { invariants: { neverClicked: ({ state }) => !state.clicked } });
