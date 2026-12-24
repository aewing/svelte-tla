import { returns, spec } from 'svelte-tla';
import Once from './Once.svelte';

export default spec(Once, {
	props: { send: returns(true) },
	ghost: { sent: 0 },
	on: { 'send.called': (ghost) => void ghost.sent++ },
	never: ['waits'],
	invariants: { sentOnce: ({ ghost }) => ghost.sent <= 1 }
});
