import { spec } from 'svelte-tla';
import Resets from './Resets.svelte';

export default spec(Resets, {
	never: ['keys', 'unmounts']
});
