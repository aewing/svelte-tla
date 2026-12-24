import { spec } from 'svelte-tla';
import Fades from './Fades.svelte';

export default spec(Fades, {
	props: { how: 'time' },
	never: ['keys', 'unmounts'],
	invariants: { neverLate: ({ state }) => !state.late }
});
