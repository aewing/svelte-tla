import { spec } from 'svelte-tla';
import Backdrop from './Backdrop.svelte';

export default spec(Backdrop, { invariants: { neverLost: ({ state }) => state.open || !state.unsaved } });
