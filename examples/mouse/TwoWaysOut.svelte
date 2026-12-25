<script>let shown=$state(true), held=$state(false), entered=$state(false), moved=$state(false), pm=$state(false), by='', t;
const close=(how)=>{ if(shown){ by=how; shown=false; } }, three=()=>close('timer'), two=()=>{t=setTimeout(three,500)}, one=()=>{t=setTimeout(two,500)};
$effect(()=>{ t=setTimeout(one,500); return ()=>clearTimeout(t); });</script>
<div role="group" style="width:300px;height:100px" onfocus={()=>{}} onmousemove={()=>pm=!shown} onmouseover={(e)=>{ if(by==='timer' && e.relatedTarget===e.currentTarget) held=true; }}>
{#if shown}<button style="display:block;width:300px;height:100px" onclick={()=>close('click')}>Saved</button>{/if}</div>
<div role="note" style="margin-top:50px" onmouseenter={()=>entered=true} onmousemove={()=>moved=true}>other</div>
