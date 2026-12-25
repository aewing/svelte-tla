import { spec } from 'svelte-tla';
import OwnText from './OwnText.svelte';

// Nobody asks for the text of what a timer calls.
export default spec(OwnText, { never: ['keys', 'unmounts'], invariants: { notAsked: ({ state }) => !state.asked } });
