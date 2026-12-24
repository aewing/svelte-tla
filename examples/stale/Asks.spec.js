import { spec } from 'svelte-tla';
import Asks from './Asks.svelte';

export default spec(Asks, {
	never: ['keys', 'unmounts']
});
