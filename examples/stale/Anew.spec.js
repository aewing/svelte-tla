import { spec } from 'svelte-tla';
import Anew from './Anew.svelte';

export default spec(Anew, {
	never: ['keys', 'unmounts']
});
