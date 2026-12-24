import { eventually, spec } from 'svelte-tla';
import Frame from './Frame.svelte';

export default spec(Frame, {
	// A page that nobody sees gets no frames, and nothing here says that it does.
	temporal: { opens: eventually(({ state }) => state.open) },
	never: ['keys', 'unmounts', 'clicks']
});
