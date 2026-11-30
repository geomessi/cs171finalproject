/* The case · socializing by age, 2003–2025. Restored from prototype 2 (Nov 29), replacing the
 * tide-mark clock (still in git history: 1a91650). Each state supports reverse and fast scrolling. */
(function () {
  const ages = ['020', '031', '038', '042', '049', '065'];
  const format = v => d3.format('.1f')(v).replace(/\.0$/, '');
  const state = { step: 0, year: null, inspectAge: '020' };
  const HOWTO = 'Hover or tap a line to read a year. Keyboard: focus the chart, then ← / →.';
  // TOP leaves room above the plot for the 2003–04 label, so it never runs into the min/day unit.
  const TOP = 48;
  let root, plot, svg, clip, gap, bridges, paths, labels, endpoints, cursor, input, summary, inspection, x, y, height;
  const average = (age, years) => story.avg(story.series(age, '600024'), years);
  const primary = () => state.step === 3 ? story.you : '020';
  // Step 0 shows every age at its 2003 start (the claim is "most social", so the others must be there); step 1 is pink alone.
  const visibleAges = () => state.step === 1 ? ['020'] : ages;
  function color(age) {
    if (state.step === 3 && age === story.you) return 'var(--accent)';
    return age === '020' ? 'var(--c-social)' : 'var(--muted)';
  }
  function inspect(year, age) { state.year = year; state.inspectAge = age || primary(); drawInspection(); }
  function drawInspection() {
    const { year, inspectAge: age } = state;
    const value = year == null ? null : story.series(age, '600024')[story.data.years.indexOf(year)];
    cursor.attr('display', year == null ? 'none' : null);
    if (year != null) {
      cursor.select('line').attr('x1', x(year)).attr('x2', x(year)).attr('y1', TOP).attr('y2', height - 38);
      cursor.select('circle').attr('display', value == null ? 'none' : null)
        .attr('cx', x(year)).attr('cy', value == null ? 0 : y(value)).style('fill', color(age));
    }
    const text = year == null ? ''
      : value == null ? `${year}: no ATUS estimate was published.`
      : `${year} · Ages ${story.ageName(age)} · ${format(value)} min/day`;
    inspection.textContent = text;
    input.attr('aria-valuenow', year == null ? (state.step === 0 ? 2004 : 2025) : year)
      .attr('aria-valuetext', year == null ? 'Use arrow keys to inspect a year.' : text);
  }
  function render(animate = false) {
    if (!root) return;
    const width = Math.max(260, plot.clientWidth);
    height = Math.max(220, plot.clientHeight);
    const left = 38, right = width < 450 ? 88 : 104, bottom = height - 38;
    x = d3.scaleLinear().domain([2003,2025]).range([left, width - right]);
    y = d3.scaleLinear().domain([0,70]).range([bottom,TOP]);
    svg.attr('viewBox', `0 0 ${width} ${height}`);
    const ticks = width < 450 ? [2003,2010,2017,2025] : [2003,2008,2013,2018,2025];
    svg.select('.drop-x').attr('transform', `translate(0,${bottom})`)
      .call(d3.axisBottom(x).tickValues(ticks).tickFormat(d3.format('d')).tickSizeOuter(0));
    svg.select('.drop-y').attr('transform', `translate(${left},0)`)
      .call(d3.axisLeft(y).tickValues([0,20,40,60]).tickSize(0).tickPadding(8)).call(g => g.select('.domain').remove());
    svg.select('.drop-grid').selectAll('line').data([0,20,40,60]).join('line').attr('class', 'opening-gridline')
      .attr('x1', left).attr('x2', x(2025)).attr('y1', y).attr('y2', y);
    svg.select('.drop-unit').attr('x', left).attr('y', 11).text('min/day');
    const duration = animate && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 1100 : 0;
    clip.interrupt().attr('x', left - 6).attr('y', 0).attr('height', height);
    clip.transition().duration(duration).ease(d3.easeCubicInOut)
      .attr('width', (state.step === 0 ? x(2004) - left + 6 : x(2025) - left + 12));
    const line = d3.line().defined(d => d[1] != null).x(d => x(d[0])).y(d => y(d[1]));
    paths.selectAll('path').data(ages, d => d).join('path').attr('class', 'drop-line').attr('data-age', d => d)
      .attr('d', age => line(story.data.years.map((year,i) => [year, story.series(age,'600024')[i]])))
      .style('stroke', color).style('stroke-width', age => age === primary() ? 3 : 1.5)
      .interrupt().transition().duration(duration ? 450 : 0)
      .style('opacity', age => state.step === 1 && age !== '020' ? 0 : age === primary() ? 1 : 0.55);
    paths.selectAll('path').filter(age => age === primary()).raise();
    // 2020: BLS published nothing. Mark the gap and bridge each visible line across it.
    story.gapMark(gap, x, TOP, bottom);
    const i2019 = story.data.years.indexOf(2019), i2021 = story.data.years.indexOf(2021);
    story.gapBridge(bridges, x, (state.step >= 1 ? visibleAges() : []).map(a => {
      const s = story.series(a, '600024');
      return { y2019: s[i2019] == null ? null : y(s[i2019]), y2021: s[i2021] == null ? null : y(s[i2021]), color: color(a) };
    }));
    // Annual lines, with two-year averages positioned at the period midpoints.
    const age = primary(), start = average(age,[2003,2004]), end = average(age,[2024,2025]);
    const points = [{ id:'first', year:2003.5, value:start, period:'2003–04' }];
    if (state.step >= 1) points.push({ id:'last', year:2024.5, value:end, period:'2024–25' });
    const point = endpoints.selectAll('g').data(points,d => d.id).join(enter => {
      const g = enter.append('g').attr('class','drop-endpoint');
      g.append('circle').attr('r',4.5); g.append('text').attr('class','drop-end-value');
      g.append('text').attr('class','drop-end-period'); return g;
    });
    point.attr('transform', d => `translate(${x(d.year)},${y(d.value)})`).style('color',color(age));
    point.select('circle').style('fill',color(age));
    point.select('.drop-end-value').attr('x',d => d.id === 'first' ? 8 : -8).attr('y',d => d.id === 'first' ? -23 : 24)   // the 2024–25 label sits below its dot: the line above it is busy
      .attr('text-anchor',d => d.id === 'first' ? 'start':'end').text(d => `${format(d.value)} min`);
    point.select('.drop-end-period').attr('x',d => d.id === 'first' ? 8 : -8).attr('y',d => d.id === 'first' ? -9 : 38)
      .attr('text-anchor',d => d.id === 'first' ? 'start':'end').text(d => d.period);
    // Leaders keep crowded age-group labels readable at the right edge.
    // Labels sit at the end of what's drawn: 2003 on step 0 (just the starts), 2025 after that.
    const i = story.data.years.indexOf(state.step === 0 ? 2003 : 2025), lx = state.step === 0 ? x(2004) + 6 : x(2025);
    const labData = visibleAges().filter(a => !(state.step === 0 && a === '020')).map(a =>   // pink's own label would sit on its 61.2 label
       ({age:a, actualY:y(story.series(a,'600024')[i])})).sort((a,b) => a.actualY-b.actualY);
    labData.forEach((d,i) => { d.labelY = Math.max(d.actualY, i ? labData[i-1].labelY+19 : TOP); });
    for (let i=labData.length-1; i>=0; i--) labData[i].labelY = Math.min(labData[i].labelY, i===labData.length-1 ? bottom-5 : labData[i+1].labelY-19);
    const lab = labels.selectAll('g').data(labData,d => d.age).join(enter => {
      const g=enter.append('g'); g.append('path'); g.append('text'); return g;
    });
    lab.select('path').attr('d',d => `M${lx+3},${d.actualY}L${lx+12},${d.labelY}H${lx+17}`)
      .attr('fill','none').style('stroke',d => color(d.age)).style('opacity',.65);
    lab.select('text').attr('x',lx+21).attr('y',d => d.labelY+4).style('fill',d => color(d.age))
      .text(d => `${state.step===3 && d.age===story.you ? 'You · ':''}${story.ageName(d.age)}`);
    summary.textContent = state.step===0 ? `${format(start)} min/day for ages 20–24 in 2003–04.`
      : `Ages ${story.ageName(age)}: ${format(start)} → ${format(end)} min/day. Down ${format(start-end)} min (${Math.round((start-end)/start*100)}%).`;
    input.attr('x',left).attr('y',TOP-2).attr('width',x(2025)-left).attr('height',bottom-TOP+2)
      .attr('aria-valuemax',state.step===0 ? 2004:2025)
      .attr('aria-label',`Inspect annual socializing for ages ${story.ageName(state.step>=2 ? story.you:'020')}`);
    root.dataset.step=state.step; drawInspection();
  }
  story.chapter('drop', {
    init(el) {
      root=document.createElement('div'); root.className='opening-panel opening-drop';
      root.innerHTML=`<p class="opening-heading">Socializing fell for every age group, most for 20–24</p><p class="opening-summary"></p>
        <div class="opening-plot"></div><p class="opening-inspection"></p>
        <p class="opening-caption">Lines: annual averages. Endpoint dots: two-year averages.</p>`;
      el.append(root); plot=root.querySelector('.opening-plot'); summary=root.querySelector('.opening-summary'); inspection=root.querySelector('.opening-inspection');
      { const h = story.howto(root, HOWTO); h.classList.add('sr-only'); root.insertBefore(h, inspection); }   // the step text says how; this stays for keyboard and screen-reader users
      svg=d3.select(plot).append('svg').attr('role','group').attr('aria-label','Socializing minutes per day, 2003–2025');
      svg.append('g').attr('class','drop-grid').attr('aria-hidden','true');
      gap=svg.append('g').attr('aria-hidden','true');
      svg.append('g').attr('class','axis drop-x'); svg.append('g').attr('class','axis drop-y'); svg.append('text').attr('class','drop-unit');
      clip=svg.append('defs').append('clipPath').attr('id','drop-reveal-clip').append('rect').attr('width',0);
      bridges=svg.append('g').attr('clip-path','url(#drop-reveal-clip)').attr('aria-hidden','true');
      paths=svg.append('g').attr('clip-path','url(#drop-reveal-clip)').attr('aria-hidden','true');
      labels=svg.append('g').attr('class','drop-labels').attr('aria-hidden','true'); endpoints=svg.append('g').attr('aria-hidden','true');
      cursor=svg.append('g').attr('class','drop-cursor').attr('aria-hidden','true'); cursor.append('line'); cursor.append('circle').attr('r',5);
      input=svg.append('rect').attr('class','drop-input').attr('fill','transparent').attr('tabindex',0).attr('role','slider')
        .attr('aria-valuemin',2003).attr('aria-valuenow',2004)
        .on('pointermove click',function(event) {
          if (event.type==='pointermove' && event.pointerType==='touch') return;
          const [px,py]=d3.pointer(event,svg.node());
          const year=Math.max(2003,Math.min(state.step===0 ? 2004:2025,Math.round(x.invert(px))));
          const i=story.data.years.indexOf(year);
          const nearest=visibleAges().filter(a => story.series(a,'600024')[i]!=null)
            .sort((a,b) => Math.abs(y(story.series(a,'600024')[i])-py)-Math.abs(y(story.series(b,'600024')[i])-py))[0];
          inspect(year,nearest);
        })
        .on('pointerleave',function() { if (document.activeElement!==this) inspect(null); })
        .on('focus',() => inspect(state.step===0 ? 2004:2025,state.step>=2 ? story.you:'020'))
        .on('blur',() => inspect(null))
        .on('keydown',event => {
          const max=state.step===0 ? 2004:2025, now=state.year==null ? max:state.year;
          const changes={ArrowLeft:now-1,ArrowDown:now-1,ArrowRight:now+1,ArrowUp:now+1,Home:2003,End:max};
          if (event.key==='Escape') { inspect(null); return; }
          if (!(event.key in changes)) return;
          event.preventDefault(); inspect(Math.max(2003,Math.min(max,changes[event.key])),state.step>=2 ? story.you:'020');
        });
      new ResizeObserver(() => render()).observe(plot); render();
    },
    step(n) { state.step=Math.max(0,Math.min(3,n)); state.year=null; render(true); },
    age() { state.year=null; render(); },
  });
})();

