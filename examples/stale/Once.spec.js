import { spec } from 'svelte-tla';
import Once from './Once.svelte';

export default spec(Once, {
	never: ['keys', 'unmounts']
});
