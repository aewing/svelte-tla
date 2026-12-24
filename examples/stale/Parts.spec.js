import { spec } from 'svelte-tla';
import Parts from './Parts.svelte';

export default spec(Parts, {
	never: ['keys', 'unmounts']
});
