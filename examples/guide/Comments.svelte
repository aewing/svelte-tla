<script lang="ts">
	let { load }: { load: () => Promise<string[]> } = $props();
	let comments = $state<string[]>([]);
	let list: HTMLElement;

	async function more() {
		comments = await load();
		list.scrollTop = 0;
	}
</script>

<ul bind:this={list}>
	{#each comments as comment}<li>{comment}</li>{/each}
</ul>
<button onclick={more}>Load comments</button>
