<script>
	// The class is only made when somebody asks, and it reads a variable of the function that was called before.
	let said = $state('');
	let ask = null;
	function keep() {
		const word = 'kept';
		ask = () =>
			new (class {
				constructor() {
					this.word = word;
				}
			})().word;
	}
</script>

<button onclick={keep}>keep</button>
<button onclick={() => (said = ask?.() ?? '')}>read</button>
<p>{said}</p>
