import { spec } from 'svelte-tla';
import Fades from './Fades.svelte';

export default spec(Fades, {
	never: ['interrupts', 'keys', 'unmounts']
});
