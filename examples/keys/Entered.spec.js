import { spec } from 'svelte-tla';
import Entered from './Entered.svelte';

export default spec(Entered, { types: ['a'], invariants: { hasName: ({ state }) => !state.sent || state.name !== '' } });
