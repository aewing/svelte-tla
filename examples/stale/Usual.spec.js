import { spec } from 'svelte-tla';
import Usual from './Usual.svelte';

export default spec(Usual, {
	never: ['keys', 'unmounts']
});
