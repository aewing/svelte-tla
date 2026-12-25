<script lang="ts">
	let box: HTMLElement;
	let width: number = $state(0);

	function measure() {
		width = box.offsetWidth;
	}
</script>

<div bind:this={box}>text</div>
<button onclick={measure}>Measure {width}</button>
