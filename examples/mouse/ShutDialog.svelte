<script>
	let d, entered = $state(false), moved = $state(false);
	$effect(()=>d.showModal());
</script>
<button style="position:fixed;inset:0;width:100%;height:100%" onmouseenter={()=>(entered=true)} onmousemove={()=>(moved=true)}>under</button>
<dialog bind:this={d}><button onclick={()=>d.close()}>Close</button></dialog>
<style>
	:global(dialog) { width: 200px; height: 100px; }
</style>
