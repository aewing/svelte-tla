import { settles, spec } from 'svelte-tla';
import LateListener from './LateListener.svelte';

export default spec(LateListener, {
	props: { load: settles({ ok: ['loaded'] }) },
	never: ['clicks', 'keys']
});
