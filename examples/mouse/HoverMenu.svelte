<!-- The menu is only for those who have a mouse, and Chrome has one here. -->
<script>
	let n = $state(0);
</script>

<div><span>Menu</span><button onclick={() => n++}>Delete</button></div>

<style>
	div {
		width: 200px;
		height: 100px;
	}
	button {
		display: none;
	}
	@media (hover: hover) and (pointer: fine) {
		div:hover button {
			display: block;
		}
	}
</style>
