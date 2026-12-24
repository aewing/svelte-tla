<script>
	// The button cannot be clicked, because something covers it. That is no mistake of the component, and the other one is.
	let first = $state(0),
		second = $state(0);
</script>

<button onclick={() => (first += 1)}>covered</button>
<div></div>
<button class="top" onclick={() => (second += 1)}>free</button>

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
