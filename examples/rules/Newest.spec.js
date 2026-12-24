import { always, eventually, spec } from 'svelte-tla';
import Newest from './Newest.svelte';

export default spec(Newest, {
	// The condition sorts the list. In the browser that must not reach the component.
	temporal: { fine: eventually(always(({ state }) => state.list.sort().length > 0 && !state.bad)) },
	never: ['keys', 'unmounts']
});
