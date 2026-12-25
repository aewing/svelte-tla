<!-- The second click has to come between one second and one and a half after the first. No order of two timers says that by itself. -->
<script>
	let first = $state(false),
		slow = $state(false),
		over = $state(false),
		next = $state(''),
		wrong = $state(false);
	function start() {
		first = true;
		setTimeout(() => (slow = true), 4000);
		setTimeout(() => (over = true), 5000);
	}
	function go() {
		next = 'waits';
		setTimeout(() => (next = slow && !over ? 'ready' : 'late'), 3000);
	}
	function finish() {
		next = 'ends';
		setTimeout(() => {
			if (!over) wrong = true;
		}, 500);
	}
</script>

<button disabled={first} onclick={start}>Start</button>
<button disabled={!first || slow || next !== ''} onclick={go}>Go</button>
<button disabled={next !== 'ready'} onclick={finish}>Finish</button>
