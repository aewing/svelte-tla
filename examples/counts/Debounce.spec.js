import { spec } from 'svelte-tla';
import Debounce from './Debounce.svelte';

export default spec(Debounce, {
	never: ['keys', 'unmounts']
});
