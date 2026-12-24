import { spec } from 'svelte-tla';
import EachVariable from './EachVariable.svelte';

export default spec(EachVariable, { invariants: { allBelowTwo: ({ state }) => Object.values(state).every((v) => v < 2) } });
