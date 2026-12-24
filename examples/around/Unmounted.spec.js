import { settles, spec } from 'svelte-tla';
import Unmounted from './Unmounted.svelte';

export default spec(Unmounted, { props: { load: settles({ ok: ['a'] }) }, atMost: { load: 2 } });
