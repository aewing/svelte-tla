import { spec } from 'svelte-tla';
import Session from './Session.svelte';

export default spec(Session, { invariants: { neverExpires: ({ state }) => !state.expired } });
