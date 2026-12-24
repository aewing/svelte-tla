import { settles, spec } from 'svelte-tla';
import LetGo from './LetGo.svelte';

export default spec(LetGo, {
	never: ['actsTwice'],
	props: { next: settles({ ok: ['now'] }) },
	invariants: { downOnlyWhileThere: ({ state }) => state.there || !state.down }
});
