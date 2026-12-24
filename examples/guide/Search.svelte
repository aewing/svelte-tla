<script lang="ts">
	let { find }: { find: (text: string) => Promise<string> } = $props();
	let text = $state('');
	let result = $state('');

	async function search() {
		const answer = await find(text);
		result = answer;
	}
</script>

<input name="search" bind:value={text} oninput={search} />
<p>{result}</p>
