import { spec } from 'svelte-tla';
import Sorts from './Sorts.svelte';

export default spec(Sorts, {
	steps: {
		few: (before, after) => after.state.list.sort().length < 9,
		sorted: (before, after) => after.state.list.every((x, i, all) => i === 0 || all[i - 1] <= x)
	},
	never: ['keys', 'unmounts']
});
