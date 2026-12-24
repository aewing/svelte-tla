import { spec } from 'svelte-tla';
import Tags from './Tags.svelte';

export default spec(Tags, {
	props: { tags: ['red', 'blue'] }
});
