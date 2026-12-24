// What a project imports as 'svelte'. Only "untrack" says more: what is not watched on purpose is never out of date.
import * as svelte from 'svelte-tla:svelte';
import { not_sure } from 'svelte-tla:again';
export * from 'svelte-tla:svelte';

export const untrack = (read) => {
	not_sure();
	return svelte.untrack(read);
};
