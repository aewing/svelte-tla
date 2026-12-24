import { spec } from 'svelte-tla';
import Older from './Older.svelte';

export default spec(Older, {
	props: { n: 0 },
	invariants: { small: ({ state }) => state.double < 4 && state.shared === 1 && JSON.stringify(state) !== '' }
});
