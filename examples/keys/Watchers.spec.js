import { spec } from 'svelte-tla';
import Watchers from './Watchers.svelte';

export default spec(Watchers, {
	never: ['unmounts', 'hurries'],
	invariants: { neverBoth: ({ state }) => state.shut !== 'ba' }
});
