import { spec } from 'svelte-tla';
import Loops from './Loops.svelte';

export default spec(Loops, {
	never: ['keys', 'unmounts']
});
