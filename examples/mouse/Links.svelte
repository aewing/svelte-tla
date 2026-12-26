<script>
	// Each click on another link is another address, and each tells the page so in a task that waits.
	let n = $state(0);
</script>

<a href="#one">one</a>
<a href="#two">two</a>
<button onclick={() => (n = 1 - n)}>{n}</button>
