import { spec } from 'svelte-tla';
import Items from './Items.svelte';

export default spec(Items, {
	never: ['keys', 'unmounts']
});
