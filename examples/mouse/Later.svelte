<script>
	// Nobody can click the first button as long as something covers it. After that it is there for everybody.
	let covered = $state(true),
		paid = $state(false);
</script>

<button onclick={() => (paid = true)}>pay</button>
{#if covered}
	<div></div>
	<button class="top" onclick={() => (covered = false)}>next</button>
{/if}

<style>
	div {
		position: fixed;
		inset: 0;
		background: white;
	}
	.top {
		position: fixed;
		top: 50px;
	}
</style>
