import { spec } from 'svelte-tla';
import Choice from './Choice.svelte';

export default spec(Choice, {
	never: ['unmounts', 'clicks']
});
