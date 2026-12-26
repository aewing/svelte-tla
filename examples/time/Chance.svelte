<script>
	let lost = $state(false);
	let played = $state(false);
	function play() {
		played = true;
		lost = Math.random() < 0.001;
	}
</script>

<button disabled={played} onclick={play}>play</button>
