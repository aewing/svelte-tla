<!-- What is in no layer wins over what is in one, whatever else the rules say. So the button is there. -->
<script>
	let n = $state(0);
</script>

<button class="more small" onclick={() => n++}>More</button>

<style>
	@layer base {
		.more.small {
			display: none;
		}
	}
	.more {
		display: inline-block;
	}
</style>
