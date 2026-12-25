<script>
	let { title, load, save, find } = $props();
	function go() {
		try {
			load().catch(() => {});
		} catch {}
		save();
		find();
	}
</script>
<button onclick={go}>go</button>{title}
