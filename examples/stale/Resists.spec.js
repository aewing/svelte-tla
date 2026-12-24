import { spec } from 'svelte-tla';
import Resists from './Resists.svelte';

export default spec(Resists, {
	never: ['keys', 'unmounts']
});
