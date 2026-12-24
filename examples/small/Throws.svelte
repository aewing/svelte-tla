<script>
	let user = $state({ name: 'Ada' });
</script>

<button onclick={() => (user = null)}>sign out</button>
<button onclick={() => (user.name = 'Grace')}>rename</button>
