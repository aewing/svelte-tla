import { spec } from 'svelte-tla';
import Counts from './Counts.svelte';

export default spec(Counts, {
	never: ['keys', 'unmounts']
});
