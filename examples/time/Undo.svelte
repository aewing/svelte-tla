<!-- Whoever saves between two and four seconds after they deleted sees "Saved" when the other timer ends. -->
<script>
	let undo = $state(false),
		saved = $state(false),
		wrong = $state(false),
		used = $state(false);
	function remove() {
		undo = true;
		setTimeout(() => {
			undo = false;
			if (saved) wrong = true;
		}, 5000);
	}
	function save() {
		used = true;
		setTimeout(() => (saved = true), 1000);
		setTimeout(() => (saved = false), 3000);
	}
</script>

<button disabled={undo || used} onclick={remove}>Delete</button>
<button disabled={!undo || used} onclick={save}>Save</button>
{#if saved}Saved{/if}
