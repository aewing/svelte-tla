<script>
	// The answer may come when the list is not there any more.
	let { load } = $props();
	let list;

	async function more() {
		const last = await load();
		list.dataset.last = last;
	}
</script>

<button onclick={more}>more</button>
<ul bind:this={list}></ul>
