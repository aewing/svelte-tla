import { settles, spec } from 'svelte-tla';
import Said from './Said.svelte';

export default spec(Said, {
	props: { save: settles({ ok: [undefined] }) },
	never: ['keys']
});
