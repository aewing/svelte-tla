import { settles, spec } from 'svelte-tla';
import Comments from './Comments.svelte';

export default spec(Comments, {
	props: { load: settles({ ok: [['Hello']] }) },
	atMost: { load: 1 }
});
