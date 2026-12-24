import { always, leadsTo, spec } from 'svelte-tla';
import Counter from './Counter.svelte';

const zero = ({ state }) => state.n === 0;
export default spec(Counter, { temporal: { nested: always(leadsTo(zero, zero)) } });
