<script>
	let { file } = $props();
	let dragged = $state(false);
</script>

<img src={file} alt="a picture" ondragstart={() => (dragged = true)} />
