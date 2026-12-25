<script>let rows=$state(['a','b','c']), hot=$state(''), moved=$state('')</script>
<ul>{#each rows as r (r)}<li onmouseenter={()=>hot=r} onmousemove={()=>moved=r}>{r} <button onclick={()=>rows=rows.filter(x=>x!==r)}>x</button></li>{/each}</ul>
