/*
 * Exhibit C, continued · Who else lost time: one table per kind of company
 * Owner: Chloe (Package 2). Rebuilt Nov 30 from the five-line chart (git history has the lines).
 *
 * Carries on from Exhibit C's empty chairs. Each kind of company gets its own table, ordered from
 * the people you live with to the people you have to make plans to see. One chair = 10 waking
 * minutes a day (two-year averages, rounded). Step 0 shows 2010–11, every seat filled; step 1 runs
 * to 2024–25: figures leave, and their chairs stay, dashed, so what's missing stays visible.
 * Companion categories overlap (time can be with family and friends at once), so tables aren't summed.
 * "Who with" data starts in 2010 and isn't published by age, so this covers everyone 15 and older.
 */
(function () {
  const PER = 10;   // minutes a day per chair
  const START = [2010, 2011], END = [2024, 2025];
  const TABLES = [
    { who: '24', name: 'Family at home' },
    { who: '03', name: 'Spouse or partner' },
    { who: '35', name: 'Coworkers' },
    { who: '42', name: 'Family elsewhere' },
    { who: '43', name: 'Friends' },
  ];
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let root, plot, svg, rows, period, summary, now = false;

  const avg = (who, ys) => story.avg(story.data.who[`${who}|000|00`] || [], ys);

  function render(animate = false) {
    if (!root) return;
    const width = Math.max(280, plot.clientWidth), height = Math.max(300, plot.clientHeight);
    const narrow = width < 520;
    const labelW = narrow ? 0 : 150, left = 8 + labelW, right = 64;
    const rowH = Math.min(78, (height - 10) / TABLES.length);
    const maxChairs = d3.max(TABLES, t => t.seats);
    const cell = Math.min(26, (width - left - right) / maxChairs);
    svg.attr('viewBox', `0 0 ${width} ${height}`);
    period.textContent = now ? '2024–25' : '2010–11';

    rows.attr('transform', (t, i) => `translate(0,${i * rowH + (narrow ? 22 : 10)})`);
    rows.select('.who-name').attr('x', narrow ? 8 : 8).attr('y', narrow ? -6 : rowH / 2 - 2).text(t => t.name);
    rows.select('.who-mins').text(t => `${Math.round(now ? t.b : t.a)} min`)
      .attr('x', t => left + t.seats * cell + 10).attr('y', rowH / 2 - 2);
    rows.select('.who-table').attr('x1', left).attr('x2', t => left + t.seats * cell).attr('y1', rowH / 2 + 6).attr('y2', rowH / 2 + 6);

    rows.each(function (t) {
      const filled = now ? t.seatsNow : t.seats;
      const seat = d3.select(this).selectAll('g.who-seat').data(d3.range(t.seats)).join(e => {
        const g = e.append('g').attr('class', 'who-seat');
        g.append('rect').attr('class', 'friends-chair').attr('x', -6).attr('y', 1).attr('width', 12).attr('height', 15).attr('rx', 2);
        const p = g.append('g').attr('class', 'friends-person');
        p.append('circle').attr('cy', -4).attr('r', 3.2);
        p.append('path').attr('d', 'M-4.5,3Q0,-1.5 4.5,3L4.5,12H-4.5Z');
        return g;
      });
      seat.attr('transform', i => `translate(${left + (i + 0.5) * cell},${rowH / 2 - 12})`);
      seat.select('.friends-chair').classed('is-empty', i => i >= filled);
      const people = seat.select('.friends-person').interrupt();
      const dur = animate && !still() ? 650 : 0;
      // The figures nearest the end of the table leave first, one after another.
      (dur ? people.transition().delay(i => Math.max(0, t.seats - 1 - i) * 60).duration(dur).ease(d3.easeCubicInOut) : people)
        .style('opacity', i => (i < filled ? 1 : 0))
        .attr('transform', i => `translate(0,${i < filled ? 0 : 12})`);
    });

    const lines = TABLES.map(t => `${t.name}: ${Math.round(now ? t.b : t.a)} minutes a day`).join('. ');
    svg.attr('aria-label', `Waking time with each kind of company, all ages 15 and older, ${now ? '2024–25' : '2010–11'}. One chair is about ${PER} minutes a day. ${lines}.`);
    summary.textContent = now
      ? 'The people at home kept their seats. Coworkers lost 4 chairs, most of them after 2020. Friends lost half.'
      : 'Every seat filled: 2010–11.';
  }

  story.chapter('who', {
    init(el) {
      TABLES.forEach(t => {
        t.a = avg(t.who, START); t.b = avg(t.who, END);
        t.seats = Math.round(t.a / PER); t.seatsNow = Math.round(t.b / PER);
      });
      root = document.createElement('div');
      root.className = 'who-panel';
      root.innerHTML = `<p class="who-heading">Who we spend waking time with <span class="chart-tag">All ages 15+</span> <span class="who-period"></span></p>
        <div class="who-plot"></div>
        <p class="who-summary" role="status" aria-live="polite"></p>
        <p class="friends-caption">One chair ≈ ${PER} minutes a day, not one person. Empty chairs compare with 2010–11.</p>`;
      el.append(root);
      plot = root.querySelector('.who-plot');
      period = root.querySelector('.who-period');
      summary = root.querySelector('.who-summary');
      svg = d3.select(plot).append('svg').attr('role', 'img');
      rows = svg.selectAll('g.who-row').data(TABLES).join(e => {
        const g = e.append('g').attr('class', 'who-row');
        g.append('text').attr('class', 'who-name');
        g.append('line').attr('class', 'friends-table who-table');
        g.append('text').attr('class', 'who-mins');
        return g;
      });
      new ResizeObserver(() => render()).observe(plot);
      render();
    },
    step(n) { const next = n >= 1; if (next !== now) { now = next; render(true); } },
  });
})();
