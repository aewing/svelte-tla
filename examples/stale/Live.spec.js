import { spec } from 'svelte-tla';
import Live from './Live.svelte';

export default spec(Live, {
	never: ['keys', 'unmounts']
});
