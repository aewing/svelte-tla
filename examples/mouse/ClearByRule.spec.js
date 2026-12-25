import { spec } from 'svelte-tla';
import ClearByRule from './ClearByRule.svelte';

// The card is not visible any more, and only a rule that a script adds to a style sheet later makes the browser look.
export default spec(ClearByRule, {
	never: ['keys', 'unmounts'],
	invariants: { quiet: ({ state }) => !state.preview }
});
