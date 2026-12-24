import { spec } from 'svelte-tla';
import Asked from './Asked.svelte';

export default spec(Asked, {
	never: ['keys', 'unmounts']
});
