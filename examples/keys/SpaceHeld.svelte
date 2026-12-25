<script>
	let down = $state(false), done = $state(false);
</script>

<button onkeydown={({ key }) => { if (key === ' ') down = true; }} onclick={() => (done = true)}>go</button>
