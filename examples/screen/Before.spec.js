import { spec } from 'svelte-tla';
import Before from './Before.svelte';

export default spec(Before, { never: ['keys', 'unmounts', 'actsTwice'], invariants: { same: ({ state }) => !state.differs } });
