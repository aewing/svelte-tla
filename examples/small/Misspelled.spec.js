import { spec } from 'svelte-tla';
import Session from '../clock/Session.svelte';

export default spec(Session, { invariants: { neverExpires: ({ state }) => !state.expierd } });
