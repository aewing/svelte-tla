import { settles, spec } from 'svelte-tla';
import Hovered from './Hovered.svelte';

export default spec(Hovered, {
	props: { next: settles({ ok: ['now'] }) },
	invariants: { neverHovered: ({ state }) => !state.found }
});
