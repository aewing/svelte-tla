import { spec } from 'svelte-tla';
import Outro from './Outro.svelte';

export default spec(Outro, { invariants: { neverLeft: ({ state, gone }) => !(gone && state.left) } });
