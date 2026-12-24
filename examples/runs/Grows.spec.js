import { spec } from 'svelte-tla';
import Grows from './Grows.svelte';

export default spec(Grows, {
	never: ['keys'],
	steps: {
		onlyGrows: (before, after) =>
			before.state.list.every((x, i) => after.state.list[i] === x) && (before.state.list === after.state.list || after.state.list.length === before.state.list.length + 1)
	}
});
