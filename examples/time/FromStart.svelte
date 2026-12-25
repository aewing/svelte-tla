<!-- One timer runs from the start, and nobody says when the click comes. -->
<script>
	let greeting = $state(true),
		saving = $state(false),
		used = $state(false),
		wrong = $state(false);
	setTimeout(() => {
		greeting = false;
		if (saving) wrong = true;
	}, 5000);
	function save() {
		used = saving = true;
		setTimeout(() => (saving = false), 3000);
	}
</script>

{#if greeting}Hello{/if}
<button disabled={used} onclick={save}>Save</button>
