import { spec } from 'svelte-tla';
import Shared from './Shared.svelte';

export default spec(Shared, { invariants: { one: ({ state }) => state.shared === 1 } });
