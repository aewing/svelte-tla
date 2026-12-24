import { spec } from 'svelte-tla';
import Kept from './Kept.svelte';

export default spec(Kept, {
	never: ['keys', 'unmounts']
});
