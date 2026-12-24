<script>
	// A Map tells nobody that something was put into it.
	const chosen = new Map();
	let last = $state('');
	let count = $derived(chosen.size);
	const choose = (name) => {
		last = name;
		chosen.set(name, true);
	};
</script>

<button onclick={() => choose('a')}>a</button>
<p>{last}</p>
{#if count > 0}<p>{count} chosen</p>{/if}
