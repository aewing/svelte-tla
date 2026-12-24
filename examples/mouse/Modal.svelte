<script>
	// A dialog can open during a click, and then the second half does not hit the button.
	let { next } = $props();
	let d, m, found = $state(false);
	next().then(() => d?.showModal());
	function click(e) { if (e.target === m && d.open) found = true; }
</script>
<main bind:this={m} onclick={click}><button>a</button><dialog bind:this={d}><i>x</i></dialog></main>
