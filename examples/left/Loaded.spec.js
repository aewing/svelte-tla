import { spec } from 'svelte-tla';
import Loaded from './Loaded.svelte';

export default spec(Loaded, { never: ['keys', 'unmounts'], invariants: { neverEarly: ({ state }) => !state.early } });
