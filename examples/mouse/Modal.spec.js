import { settles, spec } from 'svelte-tla';
import Modal from './Modal.svelte';

export default spec(Modal, {
	props: { next: settles({ ok: ['now'] }) },
	invariants: { neverFound: ({ state }) => !state.found }
});
