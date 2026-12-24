import { spec } from 'svelte-tla';
import Flashes from './Flashes.svelte';

export default spec(Flashes, {
	never: ['keys', 'unmounts']
});
