import { spec } from 'svelte-tla';
import Groups from './Groups.svelte';

export default spec(Groups, {
	never: ['unmounts', 'hurries'],
	invariants: { neverOne: ({ state }) => state.shut !== 'b' }
});
