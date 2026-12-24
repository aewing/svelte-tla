import { settles, spec } from 'svelte-tla';
import AfterTheCall from './AfterTheCall.svelte';

export default spec(AfterTheCall, { props: { close: settles({ ok: ['closed'] }) }, atMost: { close: 1 } });
