import { spec } from 'svelte-tla';
import Typed from './Typed.svelte';

export default spec(Typed, { props: { most: 2 }, invariants: { small: ({ state }) => state.n <= 2 } });
