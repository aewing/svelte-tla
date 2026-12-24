<script>
	// Nothing is in any of these, and still each of them has room for the mouse.
	let next = $state(0);
	const click = () => (next += 1);
</script>

{#if next === 0}
	<span class="icon" onclick={click}></span>
{:else if next === 1}
	<table><tbody><tr><td>a</td><th style="padding: 0" onclick={click}></th><td>b</td></tr><tr><td>c</td><td>wide</td></tr></tbody></table>
{:else if next === 2}
	<ul><li onclick={click}></li></ul>
{:else if next === 3}
	<div class="flex"><i onclick={click}></i><b>b</b></div>
{:else if next === 4}
	<section onclick={click}></section>
{:else if next === 5}
	<h1 onclick={click}><br /></h1>
{:else if next === 6}
	<pre onclick={click}>  
  
</pre>
{/if}

<style>
	.icon::before {
		content: '★';
	}
	.flex {
		display: inline-flex;
		width: 200px;
	}
	i {
		flex: 1;
	}
	section {
		aspect-ratio: 40;
	}
</style>
