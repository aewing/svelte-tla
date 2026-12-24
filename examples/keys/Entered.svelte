<script>
	// The button is off while there is no name. Enter sends the form anyway.
	let name = $state(''),
		sent = $state(false);

	function send(e) {
		e.preventDefault();
		sent = true;
	}
</script>

<form onsubmit={send}>
	<input bind:value={name} />
	{#if name}<button>send</button>{/if}
</form>
