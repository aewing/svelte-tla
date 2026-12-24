<script>
	// The newest comes first. Only what is first decides what a click does.
	let list = $state([5]),
		bad = $state(false);
	function add() {
		if (list[0] === 5) list.unshift(list.length === 1 ? 7 : 9);
		else if (list[0] === 7) bad = true;
	}
</script>

<button onclick={add}>{list.join()}{bad}</button>
