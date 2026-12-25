<script lang="ts">
	let { find }: { find: (text: string) => Promise<string> } = $props();
	let text = $state('');
	let result = $state('');
	let resultFor = $state('');

	async function search() {
		const asked = text;
		result = await find(asked);
		resultFor = asked;
	}
</script>

<input name="search" bind:value={text} oninput={search} />
{#if resultFor}<p>Results for {resultFor}: {result}</p>{/if}
