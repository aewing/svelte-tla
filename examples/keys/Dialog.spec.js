import { spec } from 'svelte-tla';
import Dialog from './Dialog.svelte';

export default spec(Dialog, {
	never: ['unmounts']
});
