<script>
	// Where the mouse is matters while its button is down if what was pressed can be dragged by then. Who had moved before that
	// drags nothing by letting go, so the click on what is around both is heard.
	let { next } = $props();
	let pressed = null,
		on = $state(false),
		found = $state(false);
	next().then(() => (on = true));
</script>
<div onmousedown={(e) => (pressed = e.target)} onclick={(e) => { if (pressed.draggable && e.target === e.currentTarget) found = true; }}>
	<p draggable={on}>a</p>
	<p>b</p>
</div>
