import { spec } from 'svelte-tla';
import Calm from './Calm.svelte';

export default spec(Calm, {
	never: ['keys', 'unmounts', 'screenChanges'],
	invariants: { tellsClosed: ({ state }) => !(state.gone && !state.closed) }
});
