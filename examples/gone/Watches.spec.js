import { spec } from 'svelte-tla';
import Watches from './Watches.svelte';

export default spec(Watches, {
	never: ['keys', 'clicks']
});
