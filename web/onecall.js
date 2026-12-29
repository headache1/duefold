(function duefoldCases() {
  'use strict';
  const $ = id => document.getElementById(id);
  const {cards, deck, result:R} = window.DUEFOLD_TIES;
  const {zero, bands} = window.DUEFOLD_CHECKS;
  const primary = R.primary, label = ['A','B'];
  const commas = x => x.toLocaleString('en-GB');
  const esc = x => String(x).replace(/[&<>"']/g, s => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
  const date = s => new Date(s+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  const percent = n => n.toFixed(1)+'%';
  const signed = n => (n>0?'+':'')+String(n).replace('-','−');
  const last = c => c.history[c.history.length-1];
  const link = p => `<a href="https://check-payment-practices.service.gov.uk/report/${p.report}" target="_blank" rel="noopener noreferrer">${date(p.end)} · ${p.late}% ↗</a>`;
  const go = id => { $('tab-'+id).click(); $('tab-'+id).focus({preventScroll:true}); };
  $('to-matched').onclick=()=>go('study');
  const panel = $('panel-call'), study = $('panel-study');
  const tour = [233,361,292]; // Explicitly illustrative cases, selected after scoring.
  const take = {guided:true, step:0, index:0, answers:new Map(), share:'10', close:R.as_of};
  const number = () => take.guided ? tour[take.step] : take.index;
  const companies = () => deck[number()].map(k=>cards[k]);
  function verdict(list) {
    if(list.some(c=>!c.outcome)) return null;
    const y = list.map(c=>c.outcome.late>=25);
    return y[0]===y[1] ? (y[0]?'both':'neither') : y.indexOf(true);
  }
  function glyph(i){return `<span class="glyph co${i}">${label[i]}</span>`;}
  function modelChoice(list){return list[0].value===list[1].value?null:Number(list[1].value>list[0].value);}
  function outcomeText(list) {
    const win = verdict(list), a = take.answers.get(number()), m = modelChoice(list);
    const me = m===null?'tied':label[m];
    const tied = win===null?'Follow-up incomplete':win==='both'?'Both reached 25%':win==='neither'?'Both stayed below 25%':null;
    const line = tied || (a===win ? 'You found the crossing.' : 'The other customer crossed.');
    const detail = list.map((c,i)=>`${label[i]} ${c.outcome?c.outcome.late+'%':'unknown'}`).join(' · ');
    let text = tied?'We keep this pair in the record, but it does not count towards your score.':m===win?'The model chose the company that later reached 25%.':'The model missed this one.';
    if (m===null) text='The model could not separate these two.';
    if(take.guided) text += [
      ' Both averaged 16 days. Whether that counts as late depends on the agreed deadline.',
      ' A company reporting 0% late today may have missed deadlines before. Check what changed before extending terms.',
      ' This time the model picked B. To judge the ranking, look at the whole list.'
    ][take.step];
    return `<div class="receipt" tabindex="-1" id="call-result" role="status">
      <div class="tag">Later filings &nbsp; / &nbsp; ${detail}</div><h2>${line}</h2>
      <div class="vote">Your call <b>${label[a]}</b><span>Model <b>${me}</b></span></div>
      <p>${text}</p></div>
      <button class="solid" data-action="${take.guided && take.step===2?'study':'next'}">${take.guided && take.step===2?'See all results':'Next pair'} <span>→</span></button>
      <button class="textbutton" data-action="${take.guided && take.step===2?'blind':'study'}">${take.guided && take.step===2?'Try the full draw':'How often did it work?'}</button>`;
  }
  function exerciseSummary() {
    let scored=0, mine=0, ai=0, seen=0;
    take.answers.forEach((a,i)=>{
      if(tour.includes(i))return;
      const cs=deck[i].map(k=>cards[k]), winner=verdict(cs);
      seen++;
      if(typeof winner!=='number')return;
      scored++; mine+=Number(a===winner); ai+=modelChoice(cs)===null?0.5:Number(modelChoice(cs)===winner);
    });
    return `${seen} tried · ${scored} with both outcomes known and one crossing · You ${mine} / Model ${ai}. Guided cases excluded. Practice only.`;
  }
  function decision() {
    const list=companies(), done=take.answers.has(number());
    const rate=last(list[0]).late, same=last(list[0]).days===last(list[1]).days;
    const head = take.guided ? `Case 0${take.step+1} / 03` : `Pair ${commas(take.index+1)} / ${commas(deck.length)}`;
    panel.innerHTML=`<div class="intro">
      <div><div class="tag">UK supplier review &nbsp; / &nbsp; 31 Dec 2025</div>
      <h1>Two customers. <em>One call.</em></h1></div>
      <p>You have time for one call before renewing terms. Both customers missed the deadline on <b>${rate}%</b> of payments due${same?`. Both took <b>${last(list[0]).days} days</b> on average to pay`:''}. Who will report at least <b>25%</b> late next time?</p>
      </div>
      <div class="casebar">
       <div class="segmented"><button data-action="guided" aria-pressed="${take.guided}">Guided cases</button><button data-action="blind" aria-pressed="${!take.guided}">Full draw</button></div>
       <span class="draw-note">${take.guided?'Examples selected after scoring':'Fixed order · no outcome filter'}</span>
       <div class="paging"><button data-action="prev" aria-label="Previous case" ${(take.guided?take.step:take.index)===0?'disabled':''}>←</button>
       <span>${head}</span><button data-action="next" aria-label="Next case" ${(take.guided?take.step===2:take.index===deck.length-1)?'disabled':''}>→</button></div>
      </div>
      <div class="folio">
       <div class="sheet">
        <div class="linehead"><h2>Payments past agreed terms</h2><span>Share by count</span></div>
        <figure data-picture id="duet" aria-label="Filing histories for the two customers"></figure>
        <div class="firms">${list.map((c,i)=>`<div>${glyph(i)}<div><strong>${esc(c.name)}</strong><span>${last(c).days} days to pay · ${date(last(c).end)}</span></div></div>`).join('')}</div>
       </div>
       <aside class="callside">${done?outcomeText(list):`<div class="tag">Your decision &nbsp; / &nbsp; 1 slot</div>
        <h2 id="choose" tabindex="-1">Who gets the call?</h2><p>Pick a customer to see who the model chose and what both reported next.</p>
        ${list.map((c,i)=>`<button class="choice co${i}" data-pick="${i}">${glyph(i)}<strong>${esc(c.name)}</strong><span>→</span></button>`).join('')}
        <div class="fine">Both customers could reach 25%, or neither might. Some follow-ups are missing.</div>`}</aside>
      </div>
      <div class="under">
       <details><summary>Inspect the public filings</summary>
        <p>Each point is a reporting period, usually six months. The dates may differ between companies. You’ll need internet access to open the filings.</p>
        <div class="filings">${list.map((c,i)=>`<div><b>${label[i]} · ${esc(c.name)}</b>${c.history.map(link).join('')}${done?(c.outcome?`<strong>Later period</strong>${link(c.outcome)}`:`<span>Untracked · ${c.status}</span>`):''}</div>`).join('')}</div>
       </details>
       ${take.guided?'<button class="textbutton" data-action="study">Explore the full study →</button>':`<form id="jump"><label for="serial">Pair number</label> <input id="serial" type="number" min="1" max="${deck.length}" required value="${take.index+1}"> <button>Go</button></form>`}
      </div>
      ${take.guided?'':`<div class="practice">${exerciseSummary()} <button class="textbutton" data-action="reset">Reset choices</button></div>`}
      <p class="context">${take.guided?'Examples selected after scoring. ':'The full draw includes missing outcomes. '}Historical exercise · 25% is an illustrative threshold. Check the contract and your own ledger before acting. <button class="textbutton" data-action="review">Open the earlier review desk →</button></p>`;
    drawDuet();
  }
  function drawDuet(){
    const fig=$('duet');
    if(!fig || !fig.clientWidth)return;
    const w=fig.clientWidth, small=w<490, h=small?214:276;
    const list=companies(), open=take.answers.has(number());
    const histories=list.map(c=>[...Array(4-c.history.length).fill(null),...c.history.map(r=>r.late), open&&c.outcome?c.outcome.late:null]);
    const max=Math.min(100,Math.max(40,Math.ceil((Math.max(...histories.flat())+3)/10)*10));
    const x=i=> (small?23:45)+i*(w-(small?52:102))/4;
    const y=v=> h-33 - v*(h-67)/max;
    const t=(xx,yy,txt,cls='',anchor='middle')=>`<text x="${xx}" y="${yy}" text-anchor="${anchor}" class="${cls}">${txt}</text>`;
    const mid=(x(3)+x(4))/2;
    const desc=list.map((c,i)=>`${label[i]} ${c.name}, ${c.history.map(h=>h.late+'%').join(', ')}${open?', later '+(c.outcome?c.outcome.late+'%':'unknown'):''}`).join('. ');
    fig.setAttribute('aria-label',desc); fig.setAttribute('role','img');
    let svg=`<svg width="100%" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false">
    <defs><pattern id="mesh" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 8L8 0" stroke="#d8d9d7" stroke-width="1"/></pattern></defs>
    <rect x="${mid}" y="8" width="${w-mid}" height="${h-32}" fill="${open?'#edf3fa':'url(#mesh)'}"/>`;
    for(let i=0;i<5;i++){
      svg+=`<path d="M${x(i)} 23 V${y(0)}" stroke="#e4e5e4"/>`+t(x(i),h-7,[small?'−3':'3 back',small?'−2':'2 back',small?'−1':'Previous','Latest','Later'][i],'axis');
    }
    svg+=`<path d="M0 ${y(0)} H${w}" stroke="#b7bec6"/><path d="M0 ${y(25)} H${mid}" stroke="#95673e" stroke-dasharray="4 5"/>`;
    const boundaryName=small?'25%':'25% line';
    if(!open) svg+=t((mid+w)/2, y(25)+4,small?'?':'Sealed','sealed');
    for(let a=0;a<2;a++){
      const seq=histories[a];
      const path=seq.map((v,i)=>v===null?'':`${x(i)},${y(v)}`).join(' ');
      svg+=`<polyline class="trace co${a}" points="${path}" stroke-width="${a?2.5:3}" ${a?'stroke-dasharray="6 4"':''} fill="none"/>`;
    }
    const canLabel = histories.every(seq=>seq[0]===null || Math.abs(y(seq[0])-y(25))>32);
    if(canLabel) svg+=t(0,y(25)-5,boundaryName,'rule','start');
    for(let i=0;i<5;i++){
      const v=histories[0][i],u=histories[1][i];
      for(let a=0;a<2;a++){
        const val=histories[a][i], other=histories[1-a][i];
        if(val===null)continue;
        if(a===1&&u===v)continue;
        const same=v===u, dy=val<other && y(val)<h-56?19:-11;
        const yy=!same && Math.abs(y(val)-y(other))<24 && val>other && y(other)>=h-56 ? -27:dy;
        const cls=same?'joint':'co'+a;
        svg+=`<circle cx="${x(i)}" cy="${y(val)}" r="${same?5:4}" class="node ${cls}"/>`;
        const mark=i===4&&!same?label[a]+' ':'';
        svg+=t(x(i),y(val)+yy,`${mark}${val}%`,cls+' value');
      }
    }
    fig.innerHTML=svg+'</svg>';
  }
  function focusCase(){
    decision();
    const target=$('call-result')||$('choose');
    target.focus({preventScroll:true});
    if(target.getBoundingClientRect().bottom>window.innerHeight || target.getBoundingClientRect().top<55)
      target.scrollIntoView({block:'center'});
  }
  panel.addEventListener('click', e=>{
    const b=e.target.closest('button'); if(!b)return;
    if(b.hasAttribute('data-pick')){
      take.answers.set(number(),Number(b.dataset.pick));focusCase();return;
    }
    const action=b.dataset.action;
    if(action==='study'||action==='review'){go(action);return;}
    if(action==='guided'||action==='blind')take.guided=action==='guided';
    else if(action==='reset')take.answers.clear();
    else if(action==='prev'||action==='next'){
      const delta=action==='prev'?-1:1;
      if(take.guided)take.step=Math.min(2,Math.max(0,take.step+delta));
      else take.index=(take.index+delta+deck.length)%deck.length;
    }else return;
    decision(); window.scrollTo(0,0); panel.querySelector('[data-action="'+(take.guided?'guided':'blind')+'"]').focus({preventScroll:true});
  });
  panel.addEventListener('submit',e=>{
    if(e.target.id!=='jump')return;
    e.preventDefault();take.index=Number($('serial').value)-1;decision();window.scrollTo(0,0);
  });
  const minute = (s) => s.slice(5,7)==='12'?'Dec '+s.slice(0,4):'Jun '+s.slice(0,4);
  const n = (v) => v.toFixed(1);
  const change = (a,b) => a===b?'no change':`${Math.abs(a-b)} ${a>b?'more':'fewer'}`;
  function ratesFig(rows, title){
    return `<figure data-picture role="img" aria-label="${esc(title+'. '+rows.map(([txt,v])=>txt+' '+percent(v)).join('. '))}" class="ruler">${rows.map(([txt,v,note],i)=>`<div><div><b>${txt}</b>${note?`<small>${note}</small>`:''}</div><div class="rail"><i style="width:${v}%"></i><strong>${percent(v)}</strong></div></div>`).join('')}</figure>`;
  }
  function auditLine(q) {
    const {fixed,learned}=window.DUEFOLD_CHECKS.lines[take.share];
    const entries=learned.map((id,i)=>{
      const c=cards[id], a=fixed.indexOf(id)<q.slots, b=i<q.slots;
      const status=a===b?(b?'Kept':'Outside'):b?'Added':'Dropped';
      return {changed:a!==b, row:`<tr><th scope="row">${esc(c.name)} <a href="https://check-payment-practices.service.gov.uk/report/${last(c).report}" target="_blank" rel="noopener noreferrer" aria-label="Latest filing for ${esc(c.name)}">↗</a></th><td>${status}</td><td>${c.outcome?link(c.outcome):'Unknown'}</td></tr>`};
    });
    return `<details><summary>Inspect ${q.tied} companies at ${q.boundary}% late</summary>
    <p>Companies that changed places appear first. Each method selects ${q.slots} companies. “Outside” means neither method selected the company.</p>
    <div class="table-wrap moved" tabindex="0" role="region" aria-label="Companies tied at the cutoff"><table class="data-table"><thead><tr><th>Customer</th><th>Model</th><th>Later period end</th></tr></thead>
    <tbody>${entries.sort((a,b)=>Number(b.changed)-Number(a.changed)).map(e=>e.row).join('')}</tbody></table></div></details>`;
  }
  function recap(){
    const q=R.queue[take.share], zeroCase=zero[take.close], alt=zeroCase.swaps[take.share], base=alt.base, adj=alt.adjusted;
    const s=zeroCase.prior,t=zeroCase.other;
    const r=primary.percent, c=primary.counts;
    const atLine=primary.by_rate[q.boundary];
    const amount=q.methods.pair.hits-q.methods.last.hits;
    const names={pair:'Pairwise model',last:'Latest share',model:'Original blend',logit:'Logistic regression',mean:'Recent average',trend:'Recent trend'};
    const lines=Object.entries(names).map(([m,name])=>`<tr><th scope="row">${name}<small>${m==='pair'||m==='last'?'Tie-break at cutoff only':'Ranks full cohort'}</small></th><td>${percent(r[m])}</td><td>${q.methods[m].hits}</td><td>${q.methods[m].unknown}</td><td>${window.DUEFOLD_FRONTIER.presets[take.share].methods[m].hits}</td></tr>`).join('');
    study.innerHTML=`<div class="intro"><div><div class="tag">31 Dec 2025 · 350 days &nbsp; / &nbsp; ${commas(R.n)} companies</div>
      <h1>Who makes <em>the list?</em></h1></div>
      <p>Payment history helped break ties overall. At the 10% cutoff, the model barely beat chance.</p></div>
      <div class="chapters">
       <section class="chapter"><div class="tag">01 &nbsp; / &nbsp; The matched test</div>
        <h2>Which customer crossed?</h2>
        <p>In ${commas(c.informative)} pairs, both customers reported the same late rate and only one later reached 25%. The model ranked that customer first ${commas(primary.wins.pair)} times.</p>
        ${ratesFig([['All tied rates',r.pair,commas(c.informative)+' pairs'],['0–14% late',bands.low.percent,commas(bands.low.n)+' pairs'],['15–24% late',bands.high.percent,commas(bands.high.n)+' pairs']], 'Share of informative pairs ranked correctly')}
        <p class="fine">A coin flip would average 50%. The overall 95% interval is ${primary.interval.map(n).join('–')}%. In the 15–24% band it spans ${bands.high.interval.map(n).join('–')}%. Companies can appear in many pairs.</p>
        <div class="pair-count"><b>${commas(window.DUEFOLD_FRONTIER.presets[take.share].methods.pair.across)} / ${commas(c.informative)}</b> qualifying pairs have one customer on the list and one off it.${q.slots===q.tied?' Everyone in the tie fits.':''}</div>
        <details><summary>Which pairs count towards the score?</summary>
        <p>${commas(R.status.observed)} usable outcomes, ${R.events} crossings. Of ${commas(R.n-R.status.observed)} unknowns, ${R.status.missing} had no filing in time, ${R.status.invalid} were invalid and ${R.status.reused} overlapped with earlier targets.</p>
        <p>We started with ${commas(c.pairs)} pairs. At least one outcome was missing in ${commas(c.unknown)}. Neither customer reached 25% in ${commas(c.neither)} pairs and both did in ${commas(c.both)}. We call the remaining pairs informative.</p>
        <p>We resampled companies within each rate 2,000 times. Removing the entire 0% group gives ${percent(bands.without_zero.percent)}. Giving each informative rate equal weight gives ${percent(R.sensitivity.equal_bands)}.</p></details>
       </section>
       <section class="chapter"><div class="tag">02 &nbsp; / &nbsp; The actual shortlist</div>
        <div class="section-head"><h2>Review ${q.reviews} companies</h2><div class="segmented">${[5,10,20].map(p=>`<button data-share="${p}" aria-pressed="${take.share==p}">${p}%</button>`).join('')}</div></div>
        <p>Start with the highest late payment rates. At <b>${q.boundary}%</b>, ${q.tied} firms tie for ${q.slots} places. Let the model decide only those places.</p>
        <p class="fine cutoff-score"><strong>${percent(atLine.wins.pair*100/atLine.counts.informative)} correct</strong> across ${commas(atLine.counts.informative)} informative pairs at ${q.boundary}% late.${take.share==='10'?` The 95% interval spans ${bands.boundary.interval.map(n).join('–')}%.`:''} </p>
        <div class="reckoning"><div><small>Fixed tie order</small><b>${q.methods.last.hits}</b> found</div><span>→</span><div><small>Model tie-break</small><b>${q.methods.pair.hits}</b> found</div></div>
        <p><strong>${q.swaps} places changed. ${amount===0?'The total stayed the same.':change(q.methods.pair.hits,q.methods.last.hits)+' documented crossing'+(Math.abs(amount)===1?'':'s')+'.'}</strong> ${q.swaps?`The model added ${q.added.hits} known crossings and dropped ${q.removed.hits}.`:'Everyone tied at the cutoff fits.'}</p>
        <p class="fine">A random draw would average ${n(q.random_tie_hits)} cases overall. With missing reports, the difference from the fixed order could range from ${signed(q.unknown_bounds[0])} to ${signed(q.unknown_bounds[1])}.</p>
        ${auditLine(q)}
        <details><summary>Compare all six methods</summary><div class="table-wrap"><table class="data-table"><thead><tr><th>Method</th><th>Pairs</th><th>Found</th><th>Unknown</th><th>Tie-only finds</th></tr></thead><tbody>${lines}</tbody></table></div>
        <p>For “Tie-only finds”, each method fills the last places. Everyone above the cutoff stays. With 337 checks, the recent average found 91 cases when it could rank everyone and 84 when it could only break the tie.</p><p>“Pairs” shows how often each method ranked the right customer first across all informative ties. In a linear model, equal rates cancel when we subtract the scores. The pair model gives each history feature the same weight at every rate. The original blend can learn interactions, yet scored just 53.5% in the 20% tie, against 71.0% across rates. At 337 checks it found 87 using the whole list, one more than fixed order.</p></details>
        <button class="textbutton" data-audit>Give all six the same places →</button>
       </section>
      </div>
      <section class="zeroes">
       <div class="tag">03 &nbsp; / &nbsp; Exploratory · identified after the test</div>
       <div class="section-head"><h2>Two kinds of zero.</h2>
        <div class="segmented">${Object.keys(zero).map(d=>`<button data-close="${d}" aria-pressed="${take.close===d}">${minute(d)}</button>`).join('')}</div></div>
       <div class="chapters">
        <div><p>Both groups reported <b>0% late</b>. How many tracked companies reached 25% in a later period?</p>
         ${ratesFig([['Earlier ≥25%',s.rate,`${s.hits} of ${s.tracked} tracked`],['None visible',t.rate,`${t.hits} of ${t.tracked} tracked`]], 'Later crossing rates among firms reporting zero')}
         <p class="fine">We lack follow-ups for ${s.unknown} companies in the first group and ${t.unknown} in the second. If none or all of them crossed, the resulting ranges would be ${s.bounds.map(n).join('–')}% and ${t.bounds.map(n).join('–')}%, respectively. A reported zero may reflect rounding or a reporting change.</p>
        </div>
        <div>
         <p>Keep the ${take.share}% budget. Move the <b>${s.n} companies that reported zero after an earlier crossing</b> to the front. The last ${s.n} companies drop off the list.</p>
         <div class="ledgerDelta"><strong>${signed(alt.delta)}</strong><div><b>${base.hits} → ${adj.hits} found in ${base.n} checks</b><span>${s.hits} added · ${alt.removed.hits} displaced · ${adj.unknown} untracked on the new list</span></div></div>
         <p class="fine">Try another date to see when this rule helped or hurt. Depending on the missing reports, the difference here could range from ${signed(alt.bounds[0])} to ${signed(alt.bounds[1])}.</p>
        </div>
       </div>
       <div class="mini-grid">${Object.keys(zero).map(d=>`<button data-close="${d}" class="jumpdate" aria-pressed="${take.close===d}">${minute(d)} <strong>${signed(zero[d].swaps[take.share].delta)}</strong></button>`).join('')}</div>
       <p class="fine">Change in documented crossings at ${take.share}% capacity. We compare against the latest rate with a fixed tie order. Follow-up is 350 days for December 2025 and 450 days for the three earlier closes.</p>
      </section>
      ${window.cutoffAudit.render(take.share)}
      <details class="more"><summary>Study design, data and limitations</summary>
      <p>We trained a regularised logistic model on ${commas(R.train_pairs)} pairs from review dates through December 2022. Each pair had the same late rate. The model compares payment histories without using names or IDs. Its score ranks customers and does not estimate the chance of default.</p>
      <p>We used the first period starting 1–200 days after 31 December 2025. We allowed 350 days for filing and excluded outcomes used in the earlier backtest. Both studies use the same UK export. We scored pairs only when we knew both outcomes and exactly one customer reached 25%. That score cannot tell you how often a call will uncover a problem.</p>
      <p>Companies can amend their reports. A change in the figures may have little to do with creditworthiness. We chose 25% for this exercise. The filings cannot show whether a call would have prevented a delay. Check the original report, your contract and your invoices.</p>
      <p><a href="../README.md">Study notes and credits</a> · <a href="https://check-payment-practices.service.gov.uk/export/" target="_blank" rel="noopener noreferrer">UK public data ↗</a></p></details>
      <div class="under"><button class="textbutton" data-view="call">← Try another call</button><button class="textbutton" data-view="evidence">Earlier backtest →</button></div>`;
    window.cutoffAudit.mount();
  }
  study.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if (b.hasAttribute('data-audit')) {
      $('audit-lab').focus({preventScroll:true});
      $('audit-lab').scrollIntoView({block:'center', behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});return;
    }
    if (b.dataset.view){go(b.dataset.view);return;}
    const isShare=!!b.dataset.share;
    if(!isShare && !b.dataset.close)return;
    if(isShare)take.share=b.dataset.share;else take.close=b.dataset.close;
    const active=Array.from(study.querySelectorAll('button')).indexOf(b);
    const open=Array.from(study.querySelectorAll('details'),d=>d.open);
    recap();
    study.querySelectorAll('details').forEach((d,i)=>d.open=open[i]);
    study.querySelectorAll('button')[active].focus({preventScroll:true});
  });
  const film=$('walkthrough'), cinema=$('cinema');
  $('watch-film').onclick=()=>{
    cinema.showModal();
    if(!film.hasAttribute('src'))film.src=film.dataset.film;
    film.play().catch(()=>{}); // The native controls remain available if autoplay is restricted.
  };
  $('stop-film').onclick=()=>cinema.close();
  cinema.onclose=()=>film.pause();
  const brief=$('brief');
  const slides=[
    ['Two customers. One call.', '20%','20%', 'Each paid in 16 days on average. You have time for one renewal check. Who later reached 25% late?', 'Customer A','Customer B'],
    ['The model picked A.', '9%', '30%', 'B crossed. A did not. This example was chosen after scoring to show a miss on a real pair.', 'A · later filing','B · later filing'],
    ['The signal faded at the cutoff.',percent(primary.percent.pair),percent(bands.boundary.percent),'Among pairs with only one crossing, history often broke the tie. At 20% late, the last places on the list, it barely beat chance.','All 34,080 informative ties','1,500 ties at the cutoff'],
    ['One fewer crossing found.',String(R.queue['10'].methods.last.hits),String(R.queue['10'].methods.pair.hits),'Same 337 checks. Resolving ties with the model changed 21 names. Check the list where a decision actually changes.', 'Fixed tie order','Model tie-break']
  ];
  let frame=0, running=false, tick=null, progress=0, from=0;
  function slide(){
    const [h,a,b,msg,la,lb]=slides[frame];
    $('brief-page').innerHTML=`<div class="tag">Duefold &nbsp; / &nbsp; ${frame+1} of 4 &nbsp; / &nbsp; Dec 2025</div>
    <h2>${h}</h2><div class="brief-values"><div>${a}<span>${la}</span></div><div>${b}<span>${lb}</span></div></div>
    <p>${msg}</p><small>UK payment practices · Historical illustration · Source and limits in Findings</small>`;
    $('brief-back').disabled=frame===0;
    $('brief-next').textContent=frame===3?'View findings →':'Next →';
    $('brief-play').textContent=running?'Pause':progress>=30000?'Replay':'Play';
    $('brief-progress').value=progress;
  }
  function stop(){running=false;clearInterval(tick);}
  function play(){
    if(running){stop();slide();return;}
    if(progress>=30000){progress=0;frame=0;}
    running=true;from=performance.now()-progress;slide();
    tick=setInterval(()=>{
      progress=Math.min(30000,performance.now()-from);
      const i=Math.min(3,Math.floor(progress/7500));
      if(i!==frame){frame=i;slide();}
      $('brief-progress').value=progress;
      if(progress>=30000){stop();slide();}
    },100);
  }
  $('brief-open').onclick=()=>{
    brief.innerHTML=`<button id="brief-close" aria-label="Close briefing">×</button>
    <div id="brief-page" aria-live="polite"></div>
    <progress id="brief-progress" aria-label="Briefing time" max="30000" value="0"></progress>
    <div class="brief-buttons"><button id="brief-back">← Back</button><button id="brief-play">Pause</button><button id="brief-next">Next →</button></div>`;
    progress=0;frame=0;brief.showModal();play();
    $('brief-close').onclick=()=>brief.close();
    $('brief-play').onclick=play;
    function seek(delta){
      stop();frame+=delta;
      if(frame===4){brief.close();go('study');return;}
      progress=7500*frame;slide();
    }
    $('brief-back').onclick=()=>seek(-1);$('brief-next').onclick=()=>seek(1);
  };
  brief.addEventListener('close',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden && running){stop();slide();}});
  document.addEventListener('duefold-view',e=>{
    if(e.detail==='call')decision();
    if(e.detail==='study')recap();
  });
  new ResizeObserver(()=>{if(!panel.hidden)drawDuet();}).observe(panel);
  decision();
  if(location.hash==='#audit'){
    go('study');
    $('audit-lab').scrollIntoView({block:'start'});
  }
})();
