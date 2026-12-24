import { spec } from 'svelte-tla';
import Sorts from './Sorts.svelte';

export default spec(Sorts, {
	// The first rule sorts what it reads. That must not hide what the second one says.
	invariants: {
		few: ({ state }) => state.list.sort().length < 9,
		sorted: ({ state }) => state.list.every((x, i, all) => i === 0 || all[i - 1] <= x)
	},
	never: ['keys', 'unmounts']
});
