<script>let open=$state(false), dismissed=$state(false)</script>
<div role="group" onfocus={()=>{}} onmouseover={()=>open=true} onmouseleave={()=>{open=false;dismissed=false}}>Info
{#if open}<span>Help <button onclick={()=>{open=false;dismissed=true}}>Close</button></span>{/if}</div>
