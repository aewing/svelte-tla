<script>
	// Each of these has only one thing in it, and room next to that.
	let next = $state(0);
	const click = (e) => (next += e.target === e.currentTarget ? 1 : 0);
</script>

{#if next === 0}
	<div class="row"><section onclick={click}><div>short</div></section><div>longer<br />than that</div></div>
{:else if next === 1}
	<article onclick={click}><div class="left">at the left</div></article>
{:else if next === 2}
	<main onclick={click}><div class="round">round</div></main>
{:else if next === 3}
	<header onclick={click}><div>above</div></header>
{:else if next === 4}
	<footer onclick={click}><div class="moved">moved</div></footer>
{/if}

<style>
	.row {
		display: flex;
	}
	article {
		overflow: hidden;
	}
	.left {
		float: left;
	}
	.round {
		border-radius: 50%;
	}
	header::after {
		content: 'more';
		display: block;
	}
	.moved {
		transform: translate(50px);
	}
</style>
