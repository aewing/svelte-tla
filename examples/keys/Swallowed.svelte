<script>
	// Leaving the field shows a message and takes the button away before the click is over.
	let value = $state(''),
		wrong = $state(false),
		sent = $state('');
</script>

<input bind:value onchange={() => (wrong = value.length < 2)} />
{#if wrong}<p>too short</p>{:else}<button onclick={() => (sent = value)}>send</button>{/if}
