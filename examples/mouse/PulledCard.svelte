<script>
	let down = $state(false), pulled = $state(false);
</script>

<button
	onmousedown={() => (down = true)}
	onmouseup={() => (down = false)}
	onmouseleave={() => (down = false)}
	onmousemove={() => { if (down) pulled = true; }}
>
	card
</button>
<p>{pulled}</p>
