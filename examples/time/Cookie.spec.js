import { spec } from 'svelte-tla';
import Cookie from './Cookie.svelte';

export default spec(Cookie, { invariants: { neverLost: ({ state }) => !state.lost } });
