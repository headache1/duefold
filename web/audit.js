(function cutoffAudit() {
  'use strict';
  const {bands, historical, capacities} = window.DUEFOLD_FRONTIER;
  const {cards,result} = window.DUEFOLD_TIES;
  const methods = {last:'Fixed order',pair:'Pairwise model',model:'Original blend',logit:'Logistic regression',mean:'Recent average',trend:'Recent trend'};
  const num = n=>n.toLocaleString('en-GB');
  const sign = n=>(n>0?'+':'')+String(n).replace('-','−');
  const fmt = n=>n.toFixed(1);
  const esc = s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const id = key=>document.getElementById(key);
  const event = key=>cards[key].outcome ? Number(cards[key].outcome.late>=25) : null;
  const count = (keys,value)=>keys.filter(key=>event(key)===value).length;
  let budget, previous, chosen='pair';

  function calculate(k) {
    const b=bands.find(group=>group.above+group.ids.length>=k);
    const seats=k-b.above, fixed=new Set(b.ids.slice(0,seats));
    const limits=b.ranges[seats-1].map(x=>x+b.found);
    const stats={};
    for (const [key,order] of Object.entries(b.orders)) {
      const selected=order.slice(0,seats).map(i=>b.ids[i]);
      const members=new Set(selected);
      const added=selected.filter(i=>!fixed.has(i)), dropped=[...fixed].filter(i=>!members.has(i));
      const h=count(selected,1), u=count(selected,null), neg=seats-h-u;
      const across=h*(b.ids.length-b.hits-b.unknown-neg)+(b.hits-h)*neg;
      const diff=count(added,1)-count(dropped,1);
      stats[key]={found:b.found+h,missing:b.missing+u,added,dropped,diff,across,
        bounds:[diff-count(dropped,null), diff+count(added,null)]};
    }
    return {b,seats,limits,stats,mean:b.found+seats*b.hits/b.ids.length};
  }

  function receipt({b,seats,stats}) {
    const row=stats[chosen], m=b.ids.length, h=b.hits;
    // BigInt keeps exact counts even for a draw from the 435 firms at zero.
    function binomial(n,k) {
      let v=1n;
      for (let i=1;i<=Math.min(k,n-k);i++) v=v*BigInt(n+1-i)/BigInt(i);
      return v;
    }
    const all=binomial(m,seats);
    let tail=0n;
    for (let i=row.found-b.found;i<=Math.min(h,seats);i++) {
      if(seats-i<=m-h)tail+=binomial(h,i)*binomial(m-h,seats-i);
    }
    return {schema:'duefold.cutoff.v1',lock:window.DUEFOLD_FRONTIER.lock,checks:budget,method:chosen,
      rate:b.rate,slots:seats,tied:m,found:row.found,unknown:row.missing,straddling:row.across,
      added:[...row.added].sort(),dropped:[...row.dropped].sort(),bounds:row.bounds,
      draws:{all:all.toString(),at_least:tail.toString()}};
  }

  function download() {
    const blob=new Blob([JSON.stringify(receipt(calculate(budget)),null,2)+'\n'],{type:'application/json'});
    const url=URL.createObjectURL(blob), a=document.createElement('a');
    a.href=url;a.download=`Duefold-${budget}-${chosen}.json`;a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }

  function controls(k) {
    return `<div class="capacity-controls">
      <label for="capacity">Checks</label>
      <button data-step="-1" aria-label="One fewer check">−</button><input id="capacity" type="number" min="1" max="${result.n}" value="${k}" required>
      <button data-step="1" aria-label="One more check">+</button>
      <input aria-label="Adjust the number of checks" id="budget-track" type="range" min="1" max="${result.n}" value="${k}">
      <div class="segmented">${[5,10,20].map(p=>`<button data-budget="${result.queue[p].reviews}">${p}%</button>`).join('')}</div>
    </div>`;
  }

  function draw() {
    const resultAtBudget=calculate(budget);
    const {b,seats,limits:[min,lo,hi,max],stats,mean}=resultAtBudget;
    id('capacity').value=budget;
    id('budget-track').value=budget;
    document.querySelectorAll('[data-budget]').forEach(btn=>btn.setAttribute('aria-pressed',Number(btn.dataset.budget)===budget));
    document.querySelectorAll('[data-step]').forEach(btn=>btn.disabled=Number(btn.dataset.step)+budget<1 || Number(btn.dataset.step)+budget>result.n);
    const pos=x=>max===min?50:100*(x-min)/(max-min);
    const active=stats[chosen], total=capacities[chosen];
    const group=result.primary.by_rate[b.rate], pairs=group.counts.informative;
    const excess=group.wins.pair-pairs/2;
    const rows=Object.entries(methods).map(([key,name])=>{
      const row=stats[key];
      return `<button type="button" data-order="${key}" aria-pressed="${key===chosen}" aria-label="${name}, ${row.found} found, ${row.missing} unknown, ${row.added.length} swaps">
       <span>${name}</span>
       <span class="reference" aria-hidden="true"><i style="left:${pos(lo)}%;width:${pos(hi)-pos(lo)}%"></i><b style="left:${pos(row.found)}%"></b></span>
       <strong>${row.found}</strong><span>${row.missing}</span><span>${row.added.length}</span></button>`;
    }).join('');
    id('audit-board').innerHTML=`<div class="audit-caption" aria-live="polite"><b>${num(b.above)} places fixed.</b> ${seats} of ${b.ids.length} firms at ${b.rate}% fill the rest.</div>
      <div class="order-head"><span>Tie-break only</span><span>${min===max?min:min+' – '+max} possible</span><span>Found</span><span>Unknown</span><span>Swaps</span></div>
      ${rows}
      <p class="fine reference-note">${max===min?'Every order finds the same number of cases.':`<span class="shade-label">Shaded band · </span>A random draw finds <b>${lo}–${hi}</b> cases overall (central 95%). The average is ${mean.toFixed(2)}.`} Select a row to audit it.</p>`;
    id('audit-copy').innerHTML=`<div class="tag">${methods[chosen]} &nbsp; / &nbsp; ${num(budget)} checks</div>
      <h3>${active.added.length?`${count(active.added,1)} in, ${count(active.dropped,1)} out.`:'No swaps.'}</h3>
      <p>${active.added.length?`This method replaces ${active.added.length} ${active.added.length===1?"name":"names"} on the fixed list. It finds <b>${active.diff===0?"the same number of":Math.abs(active.diff)+(active.diff>0?" more":" fewer")}</b> documented ${Math.abs(active.diff)===1?"crossing":"crossings"}. With missing reports, the difference could range from ${sign(active.bounds[0])} to ${sign(active.bounds[1])}.`:'This method selects the same companies as the fixed order.'}</p>
      <p>Of <b>${num(result.primary.counts.informative)}</b> informative pairs, <b>${num(active.across)}</b> have one company on the list and one off it. ${seats===b.ids.length?'Everyone tied here fits.':`Only companies tied at ${b.rate}% can change places.`}</p>
      <p class="fine">Across ${num(result.n)} budgets, this method beats the fixed order at ${num(total.ahead)}, ties at ${num(total.equal)} and trails at ${num(total.behind)}. Adjacent lists overlap.</p>`;
    id('edge-note').textContent=`Giving half a point for each tie sets the baseline. The pair model beat it by ${num(result.primary.wins.pair-result.primary.counts.informative/2)} points overall. In the ${b.rate}% group it scored ${num(group.wins.pair)} out of ${num(pairs)} points, a difference of ${num(excess)} from that group’s baseline. This includes pairs on the same side of the cutoff.`;
    const {draws}=receipt(resultAtBudget);
    const fraction=Number(draws.at_least)/Number(draws.all);
    const display=fraction<.0005?'&lt;0.1':fraction>.9995&&draws.at_least!==draws.all?'&gt;99.9':fmt(100*fraction);
    id('random-chance').innerHTML=`<strong>${display}%</strong><span>of random draws at this cutoff would find <b>${active.found} or more</b> overall, matching or beating the selected order.<small>Only the order changes. The filings and budget stay fixed.</small></span>`;
    const detail=id('changed-names');
    detail.hidden=!active.added.length;
    detail.querySelector('summary').textContent=`Inspect ${active.added.length} additions and ${active.dropped.length} removals · original filings`;
    if(detail.open) filings();
  }

  function filings() {
    const active=calculate(budget).stats[chosen];
    const link=r=>`<a href="https://check-payment-practices.service.gov.uk/report/${r.report}/" target="_blank" rel="noopener noreferrer">${r.end} · ${r.late}% ↗</a>`;
    const row=(key,action)=>{
      const c=cards[key];
      return `<tr><th scope="row">${esc(c.name)}</th><td>${action}</td><td>${link(c.history.at(-1))}</td><td>${c.outcome?link(c.outcome):'Unknown'}</td></tr>`;
    };
    id('changed-rows').innerHTML=active.added.map(k=>row(k,'Added')).join('')+active.dropped.map(k=>row(k,'Dropped')).join('');
  }

  function checkWeights() {
    const checks=Object.entries(historical).map(([day,v])=>{
      const c=v.comparisons.boundary, m=v.cut.methods;
      return `<tr><th scope="row">${day}</th><td>${v.cut.slots} of ${v.cut.tied}</td><td>${fmt(c.pair)}% → ${fmt(c.varying)}%</td><td>${c.interval.map(fmt).join(' to ')}</td><td>${m.pair.hits} → ${m.varying.hits}</td></tr>`;
    }).join('');
    return `<details class="explain-fit"><summary>Should payment history carry more weight at some rates?</summary>
      <p>When we subtract two linear scores, equal late rates cancel out. The model gives payment history the same weight at every rate. The original blend includes boosted trees that can use interactions. It scored 71.0% across informative pairs, but 53.5% within the 20% tie. At 337 checks it found 87 by reordering the whole list and 85 when restricted to the same 34 places.</p>
      <p>On two earlier dates we trained both versions on the same pairs. Each arrow shows the result with fixed weights first, then with weights that vary by late rate. Both 10% cutoffs fell at 21% late.</p>
      <div class="table-wrap" role="region" tabindex="0" aria-label="Interaction test results"><table class="data-table"><thead><tr><th>Earlier date</th><th>Places</th><th>Cutoff pairs correct</th><th>95% interval for change (pp)</th><th>Found overall</th></tr></thead><tbody>${checks}</tbody></table></div>
      <p>The change went in opposite directions on the two dates. Both intervals include zero. We used the same export with 450 days of follow-up and 2,000 paired bootstrap samples of companies per date. We left the December 2025 predictions unchanged.</p></details>`;
  }

  function render(share) {
    if(previous!==share) budget=result.queue[share].reviews;
    previous=share;
    return `<section class="chapter audit-lab" id="audit-lab" tabindex="-1">
      <div class="tag">04 &nbsp; / &nbsp; Cutoff audit · Dec 2025 · Exploratory</div>
      <div class="section-head"><h2>Same places. Six ways to fill them.</h2>${controls(budget)}</div>
      <div class="audit-panels"><div id="audit-board"></div><div id="audit-copy"></div></div>
      <div class="receipt-row"><div id="random-chance"></div><button class="textbutton" id="receipt" type="button">Save audit · JSON ↓</button></div>
      <details id="changed-names"><summary>Inspect the swaps</summary><div class="table-wrap moved" role="region" aria-label="Changed companies" tabindex="0"><table class="data-table"><thead><tr><th>Customer</th><th>Change</th><th>Latest filing</th><th>Later filing</th></tr></thead><tbody id="changed-rows"></tbody></table></div></details>
      ${checkWeights()}
      <details><summary>How to read the range and the pairs</summary><p>Everyone above the cutoff stays on the list. The scale shows how few or how many crossings you could find by changing the tie order alone. The shaded band covers the central 95% of random draws without replacement, using exact hypergeometric quantiles. It applies to this budget and these filings. A company with no follow-up still takes a place and adds nothing to the documented count.</p><p id="edge-note"></p><p>Save an audit to check the swaps, the range for missing outcomes and how many draws match or beat this total. From the source folder, run <code>python -m duefold.receipt FILE.json</code>, replacing FILE.json with your download. The file includes public company numbers and your chosen method. It leaves out personal notes.</p><p>Changing the budget here affects only this audit. Choosing a budget in section 02 resets this one.</p></details>
    </section>`;
  }
  function mount() {
    const lab=id('audit-lab');
    id('receipt').onclick=download;
    id('changed-names').addEventListener('toggle',e=>{if(e.target.open)filings();});
    lab.addEventListener('click',e=>{
      const button=e.target.closest('button');if(!button)return;
      if(button.dataset.order)chosen=button.dataset.order;
      else if(button.dataset.step)budget+=Number(button.dataset.step);
      else if(button.dataset.budget)budget=Number(button.dataset.budget);
      else return;
      draw();
      if(button.dataset.order)lab.querySelector('[data-order="'+chosen+'"]').focus({preventScroll:true});
    });
    id('capacity').onchange=e=>{if(e.target.validity.valid)budget=e.target.valueAsNumber;draw();};
    id('capacity').onkeydown=e=>{if(e.key==='Enter')e.target.blur();};
    id('budget-track').oninput=e=>{budget=e.target.valueAsNumber;draw();};
    draw();
  }
  window.cutoffAudit={render,mount};
})();
