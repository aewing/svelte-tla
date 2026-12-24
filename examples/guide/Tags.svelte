<script lang="ts">
	let { tags }: { tags: string[] } = $props();
	const chosen = new Set<string>();
</script>

{#each tags as tag (tag)}
	<button onclick={() => chosen.add(tag)}>{tag}</button>
{/each}
<p>{chosen.size} chosen</p>
