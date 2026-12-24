import { spec } from 'svelte-tla';
import Swallowed from './Swallowed.svelte';

export default spec(Swallowed, { types: ['ab'], invariants: { longEnough: ({ state }) => state.sent !== 'a' } });
