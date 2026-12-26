<script>
	// What folds up can still be used, which the tool does not follow, and says so.
	let open = $state(false),
		late = $state(false);
</script>

<details bind:open>
	<summary>More</summary>
	<button onclick={() => (late = !open)}>Item</button>
</details>

<style>
	details::details-content {
		transition: content-visibility 0.4s allow-discrete;
	}
</style>
