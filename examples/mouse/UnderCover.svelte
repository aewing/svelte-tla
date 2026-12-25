<script>let shown=$state(true), entered=$state(false), moved=$state(false)</script>
<div style="position:relative;width:200px;height:100px">
<button style="position:absolute;inset:0" onmouseenter={()=>entered=true} onmousemove={()=>moved=true}>under</button>
{#if shown}<button style="position:absolute;inset:0" onclick={()=>shown=false}>cover</button>{/if}</div>
