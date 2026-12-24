import { spec } from 'svelte-tla';
import Left from './Left.svelte';

export default spec(Left, { types: ['ab'], invariants: { neverWrong: ({ state }) => !state.wrong } });
