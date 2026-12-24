import { any, eventually, spec, weak } from 'svelte-tla';
import Saves from './Saves.svelte';

export default spec(Saves, {
	props: { text: any('a', 'b') },
	temporal: { saves: eventually(({ state }) => state.saved !== '') },
	// Each timer runs or is stopped, and here each one is stopped.
	fairness: [weak('timers')],
	never: ['keys', 'unmounts', 'clicks']
});
