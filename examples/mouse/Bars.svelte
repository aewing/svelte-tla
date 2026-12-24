<script>
	// Only the scroll bars of the outer box are free, and a click on those is none for the page.
	let n = $state(0);
</script>

<div class="outer" onclick={() => n++}><div onclick={(event) => event.stopPropagation()}>x</div></div>

<style>
	.outer {
		overflow: scroll;
	}
</style>
