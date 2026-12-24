import { spec } from 'svelte-tla';
import Apart from './Apart.svelte';

export default spec(Apart, {
	never: ['keys', 'unmounts']
});
