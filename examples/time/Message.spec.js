import { spec } from 'svelte-tla';
import Message from './Message.svelte';

export default spec(Message, {
	invariants: { neverLate: ({ state }) => !state.late },
	never: ['keys']
});
