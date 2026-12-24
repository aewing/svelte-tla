import { spec } from 'svelte-tla';
import Unread from './Unread.svelte';

export default spec(Unread, {
	never: ['keys', 'unmounts']
});
