import { spec } from 'svelte-tla';
import Scrolls from './Scrolls.svelte';

export default spec(Scrolls, {
	never: ['clicks', 'keys', 'unmounts']
});
