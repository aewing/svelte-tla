import { spec } from 'svelte-tla';
import Meet from './Meet.svelte';

export default spec(Meet, {
	never: ['keys', 'unmounts']
});
