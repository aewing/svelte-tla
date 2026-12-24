<script>
	// The last tick is at 200 ms, and the page began a little earlier than the component.
	let ticks = $state(0),
		bad = $state(false);
	const timer = setInterval(() => ++ticks === 4 && clearInterval(timer), 50);
	const click = (event) => {
		if (event.timeStamp > 200 && performance.mark('click').startTime > 200) bad = true;
	};
</script>

<button onclick={click} disabled={ticks < 4}>{ticks}</button>
