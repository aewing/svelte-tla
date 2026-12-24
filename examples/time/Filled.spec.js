import { spec } from 'svelte-tla';
import Filled from './Filled.svelte';

export default spec(Filled, {
	never: ['keys', 'unmounts']
});
