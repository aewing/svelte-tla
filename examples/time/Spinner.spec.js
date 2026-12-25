import { spec } from 'svelte-tla';
import Spinner from './Spinner.svelte';

export default spec(Spinner, {
	never: ['keys', 'unmounts', 'actsTwice'],
	invariants: { one: ({ state }) => !(state.waits && state.done) }
});
