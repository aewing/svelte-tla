<script>import { fade } from 'svelte/transition'; let shown=$state(true), done=$state(false), early=$state(false)</script>
<div style="position:relative;width:200px;height:100px">
<button style="position:absolute;inset:0" onmouseenter={()=>{ if (!shown && !done) early=true; }}>under</button>
{#if shown}<button style="position:absolute;inset:0" onclick={()=>shown=false}>cover</button>{/if}</div>
{#if !shown}<p in:fade onintroend={()=>done=true}>x</p>{/if}
