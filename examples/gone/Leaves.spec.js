import { spec } from 'svelte-tla';
import Leaves from './Leaves.svelte';

export default spec(Leaves, {
	never: ['clicks', 'keys'],
	leaves: ['a listener for resize on the window', 'a timer that goes every 60000 ms']
});
