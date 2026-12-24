import { spec } from 'svelte-tla';
import Told from './Told.svelte';

export default spec(Told, {
	never: ['interrupts', 'keys', 'unmounts']
});
