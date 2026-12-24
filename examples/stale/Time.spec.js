import { spec } from 'svelte-tla';
import Time from './Time.svelte';

export default spec(Time, {
	never: ['keys', 'unmounts']
});
