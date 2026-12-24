<script lang="ts">
	let price = $state('');

	async function load() {
		const response = await fetch('/price');
		price = await response.text();
	}
</script>

<button onclick={load}>Show price</button>
<p>{price}</p>
