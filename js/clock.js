/*
 * Hero + Chapter 6 · The melting clock (NOVEL VIEW)
 * Owner: Georgia (Package 3). Only this package edits this file.
 *
 * One average day as a 24-hour clock face that melts as the years pass.
 *
 * What is data and what is metaphor:
 * - DATA: each wedge's angle is exact (minutes / 1,440 × 360°). The year, the minutes in the
 *   center and the tooltip numbers come straight from data/atus.json.
 * - METAPHOR: under the socializing wedge the rim softens and pink drips hang off the clock,
 *   longer as more minutes are lost since 2003–04 (smoothed over three years so single noisy
 *   years don't jerk it around). Falling drops fill a pool; one drop ≈ 2 minutes.
 *   The melt stays outside the wedges so it never changes what people read.
 * - LOOK (STYLEGUIDE.md): every wedge is dimmed toward the night background; socializing is the
 *   only bright, glowing shape. Pink means socializing only; sand means "you" only.
 * - The wedges show how much of the day each activity takes, not when it happens.
 *   Socializing is rotated to the bottom so it melts with gravity.
 *
 * With WebGL, the 3D world (world.js) is the clock: the hero shows it in 2003 and chapter 6 gets a
 * control card (Play, year slider, readouts). Without WebGL, this file draws the 2D clock instead.
 */
(function () {
  const SOCIAL = '600024';
  const SHORT = {
    '600001': 'Sleep & personal care', '600013': 'Working', '600016': 'Education', '600003': 'Chores',
    '600007': 'Caring at home', '600010': 'Caring for others', '600018': 'Shopping', '600022': 'Eating',
    '600024': 'Socializing', '600025': 'TV', 'leis': 'Other leisure', '600030': 'Civic & religious',
    '600033': 'Calls & email', '600034': 'Other',
  };
  const MIN_PER_DROP = 2;
  const SAG_PER_MIN = 3.4;   // px of rim sag per minute lost
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dur = ms => (reduceMotion ? 0 : ms);
  const fmt = m => (m >= 60 ? `${Math.floor(m / 60)}h ${String(Math.round(m % 60)).padStart(2, '0')}m` : `${Math.round(m)} min`);
  let uid = 0;

  function makeClock(el, { interactive }) {
    const id = `clock${uid++}`;
    const W = 600, H = interactive ? 640 : 560, cx = 300, cy = 262, R = 196, R0 = 96, RIM = R + 12;
    const POOL_Y = H - 42;
    let age = story.you, year = 2003, timer = null, dropsShown = 0;

    el.classList.add('clock-viz');
    const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img');
    const defs = svg.append('defs');
    const sheen = defs.append('linearGradient').attr('id', `${id}-sheen`).attr('x1', 0).attr('y1', 0).attr('x2', 1).attr('y2', 1);
    [['0%', '--pearl-a'], ['55%', '--pearl-b'], ['100%', '--pearl-c']].forEach(([o, v]) => sheen.append('stop').attr('offset', o).style('stop-color', `var(${v})`));
    const SHEEN = `url(#${id}-sheen)`;
    const glow = defs.append('filter').attr('id', `${id}-glow`).attr('x', '-50%').attr('y', '-50%').attr('width', '200%').attr('height', '200%');
    glow.append('feGaussianBlur').attr('stdDeviation', 7).attr('result', 'b');
    const merge = glow.append('feMerge'); merge.append('feMergeNode').attr('in', 'b'); merge.append('feMergeNode').attr('in', 'SourceGraphic');
    const GLOW = `url(#${id}-glow)`;
    const dusk = code => `color-mix(in srgb, ${story.color(code)} 52%, var(--bg))`;

    const gPool = svg.append('g');
    const rim = svg.append('path').attr('class', 'clock-rim').attr('fill', 'none').attr('stroke', 'var(--muted)').attr('stroke-opacity', 0.55).attr('stroke-width', 1.2);
    const gDrips = svg.append('g').attr('filter', GLOW);
    const gTicks = svg.append('g').attr('transform', `translate(${cx},${cy})`);
    const gWedges = svg.append('g').attr('transform', `translate(${cx},${cy})`);
    const gLabels = svg.append('g').attr('transform', `translate(${cx},${cy})`).attr('pointer-events', 'none');
    const gCenter = svg.append('g').attr('transform', `translate(${cx},${cy})`).attr('text-anchor', 'middle').attr('pointer-events', 'none');
    const gDrops = svg.append('g');

    // 24 ticks, one per hour of the day
    gTicks.selectAll('line').data(d3.range(24)).join('line')
      .attr('x1', d => (R + 3) * Math.sin(d * Math.PI / 12)).attr('y1', d => -(R + 3) * Math.cos(d * Math.PI / 12))
      .attr('x2', d => (R + (d % 6 ? 7 : 10)) * Math.sin(d * Math.PI / 12)).attr('y2', d => -(R + (d % 6 ? 7 : 10)) * Math.cos(d * Math.PI / 12))
      .attr('stroke', 'var(--faint)').attr('stroke-width', d => (d % 6 ? 1 : 1.6));

    const yearText = gCenter.append('text').attr('class', 'clock-year').attr('y', -2);
    const socText = gCenter.append('text').attr('class', 'clock-soc').attr('y', 28);
    gCenter.append('text').attr('class', 'clock-soc-label').attr('y', 46).text('socializing a day');

    const pool = gPool.append('ellipse').attr('cx', cx).attr('cy', POOL_Y).attr('rx', 0).attr('ry', 0).style('fill', 'var(--c-social)').attr('opacity', 0.75).attr('filter', `url(#${id}-glow)`);
    const poolText = gPool.append('text').attr('class', 'clock-pool-label').attr('x', cx).attr('y', POOL_Y + 30).attr('text-anchor', 'middle');

    const arc = d3.arc().innerRadius(R0).outerRadius(R);
    const pie = d3.pie().sort(null).value(d => d.min);

    const tip = d3.select(el).append('div').attr('class', 'clock-tip').attr('hidden', true);

    // ----- data for a year -----
    function dayFor(a, y) {
      const i = story.data.years.indexOf(y);
      const parts = story.DAY_PARTS.map(code => ({ code, min: story.series(a, code)?.[i] }));
      if (parts.some(p => p.min == null)) return null;
      const arcs = pie(parts);
      const s = arcs.find(d => d.data.code === SOCIAL);
      const turn = Math.PI - (s.startAngle + s.endAngle) / 2;   // put socializing at the bottom
      arcs.forEach(d => { d.startAngle += turn; d.endAngle += turn; });
      return arcs;
    }
    const validYears = a => story.data.years.filter(y => dayFor(a, y));
    const baseline = a => story.avg(story.series(a, SOCIAL), [2003, 2004]);
    function lostBy(a, y) {           // smoothed minutes of socializing lost vs 2003–04, never negative
      const s = story.series(a, SOCIAL), ys = story.data.years;
      const near = [y - 1, y, y + 1].map(t => s[ys.indexOf(t)]).filter(v => v != null);
      return Math.max(0, baseline(a) - d3.mean(near));
    }

    // ----- the rim: a circle pulled down under socializing -----
    function rimPath(sag) {
      const pts = d3.range(0, 2 * Math.PI, Math.PI / 90).map(t => {
        const pull = sag * Math.exp(-(((t - Math.PI) / 0.34) ** 2));
        return [cx + RIM * Math.sin(t), cy - RIM * Math.cos(t) + pull];
      });
      return d3.line().curve(d3.curveCatmullRomClosed)(pts);
    }

    // Hanging drips: offset from the bottom center, width, and share of the full drip length
    const DRIPS = [{ dx: -30, w: 5, len: 0.4 }, { dx: -14, w: 7, len: 0.78 }, { dx: 0, w: 10, len: 1 }, { dx: 15, w: 6, len: 0.6 }, { dx: 29, w: 4, len: 0.3 }];
    function dripPath(x, y0, w, L) {   // a soft stem with a round bead at the end
      const r = w / 2, b = w * 0.8, Ls = Math.max(0, L);
      if (Ls < 1) return `M${x - r},${y0} L${x + r},${y0} Z`;
      return `M${x - r},${y0} C${x - r},${y0 + Ls * 0.5} ${x - b},${y0 + Ls - b} ${x - b},${y0 + Ls} `
        + `A${b},${b} 0 1 0 ${x + b},${y0 + Ls} C${x + b},${y0 + Ls - b} ${x + r},${y0 + Ls * 0.5} ${x + r},${y0} Z`;
    }

    function setPool(n) {
      pool.transition().duration(dur(300)).attr('rx', n ? 8 + n * 3.2 : 0).attr('ry', n ? 3 + n * 0.35 : 0);
    }

    function render(y, { t = 450, drip = false } = {}) {
      const arcs = dayFor(age, y);
      if (!arcs) return;
      year = y;

      gWedges.selectAll('path').data(arcs, d => d.data.code).join(
        enter => enter.append('path').each(function (d) { this._a = d; })
          .attr('d', arc).attr('stroke', 'var(--bg)').attr('stroke-width', 1)
          .on('mousemove', (e, d) => showTip(e, d)).on('mouseleave', () => tip.attr('hidden', true)),
      )
        .style('fill', d => (d.data.code === SOCIAL ? 'var(--c-social)' : dusk(d.data.code)))
        .attr('filter', d => (d.data.code === SOCIAL ? GLOW : null))
        .attr('stroke', d => (d.data.code === SOCIAL ? SHEEN : 'var(--bg)'))
        .attr('stroke-width', d => (d.data.code === SOCIAL ? 1.5 : 1))
        .transition().duration(dur(t)).ease(d3.easeCubicInOut)
        .attrTween('d', function (d) { const i = d3.interpolate(this._a, d); this._a = i(1); return k => arc(i(k)); });

      const big = arcs.filter(d => d.endAngle - d.startAngle > 0.42);
      gLabels.selectAll('g').data(big, d => d.data.code).join(enter => {
        const g = enter.append('g').attr('class', 'clock-label');
        g.append('text').attr('class', 'n');
        g.append('text').attr('class', 'v').attr('dy', 14);
        return g;
      })
        .transition().duration(dur(t)).attr('transform', d => { const [x, yy] = arc.centroid(d); return `translate(${x},${yy})`; });
      gLabels.selectAll('g').select('.n').text(d => SHORT[d.data.code]);
      gLabels.selectAll('g').select('.v').text(d => fmt(d.data.min));

      const soc = arcs.find(d => d.data.code === SOCIAL).data.min;
      yearText.text(y);
      socText.text(`${Math.round(soc)} min`);

      const lost = lostBy(age, y);
      const sag = Math.min(90, lost * SAG_PER_MIN);
      rim.transition().duration(dur(t)).ease(d3.easeCubicInOut).attr('d', rimPath(sag * 0.28));
      const rimY = cy + RIM + sag * 0.28;
      gDrips.selectAll('path').data(DRIPS).join('path').style('fill', 'var(--c-social)')
        .transition().duration(dur(t)).ease(d3.easeCubicInOut)
        .attr('d', d => dripPath(cx + d.dx, rimY - 3 - Math.abs(d.dx) * 0.12, d.w, sag * d.len));

      const target = Math.round(lost / MIN_PER_DROP);
      if (drip && !reduceMotion && target > dropsShown) {
        const tipY = cy + RIM + Math.min(90, lost * SAG_PER_MIN) * 1.28;
        d3.range(target - dropsShown).forEach(k => {
          gDrops.append('circle').attr('cx', cx + (Math.random() - 0.5) * 4).attr('cy', tipY).attr('r', 4)
            .style('fill', 'var(--c-social)')
            .transition().delay(k * 120).duration(650).ease(d3.easeQuadIn).attr('cy', POOL_Y)
            .on('end', function () { d3.select(this).remove(); });
        });
        setTimeout(() => setPool(target), 650);
      } else {
        setPool(target);
      }
      dropsShown = target;
      const lostRaw = baseline(age) - story.avg(story.series(age, SOCIAL), [y - 1, y].filter(v => v !== 2020));
      poolText.text(y <= 2004 ? '' : lostRaw > 0.5 ? `−${Math.round(lostRaw)} min a day vs. 2003–04` : 'about the same as 2003–04');

      if (interactive) { slider.property('value', y); out.text(y); }
    }

    function showTip(e, d) {
      const box = el.getBoundingClientRect();
      tip.attr('hidden', null).html(`<b>${story.ACTIVITIES[d.data.code].name}</b><span>${fmt(d.data.min)} a day in ${year}</span>`)
        .style('left', `${Math.min(e.clientX - box.left + 12, box.width - 190)}px`).style('top', `${e.clientY - box.top + 12}px`);
    }

    // ----- controls (chapter version only) -----
    let slider, out, playBtn;
    function stop() { if (timer) { timer.stop(); timer = null; } if (playBtn) playBtn.text('Play 2003 → 2025'); }
    function play() {
      stop();
      const ys = validYears(age);
      if (reduceMotion) { render(ys.at(-1), { t: 0 }); return; }
      let i = 0;
      dropsShown = 0;
      render(ys[0], { t: 0 });
      if (playBtn) playBtn.text('Pause');
      timer = d3.interval(() => {
        i += 1;
        if (i >= ys.length) { stop(); return; }
        render(ys[i], { t: 260, drip: true });
      }, 300);
    }
    if (interactive) {
      const c = d3.select(el).append('div').attr('class', 'clock-controls');
      playBtn = c.append('button').attr('type', 'button').attr('id', 'clock-play').text('Play 2003 → 2025')
        .on('click', () => (timer ? stop() : play()));
      slider = c.append('input').attr('type', 'range').attr('id', 'clock-year').attr('min', 2003).attr('max', 2025).attr('step', 1)
        .attr('aria-label', 'Year').on('input', function () {
          stop();
          let y = +this.value;
          if (y === 2020) y = year < 2020 ? 2021 : 2019;
          render(y, { t: 200 });
        });
      out = c.append('output').attr('for', 'clock-year').attr('class', 'clock-out');
      d3.select(el).append('p').attr('class', 'clock-note')
        .text('Each tick is one hour. Wedges show how much of an average day goes to each activity, not when. Each drop is about 2 minutes of socializing lost since 2003–04. No 2020 estimate.');
    }

    return {
      render, play, stop,
      setAge(a) { age = a; stop(); const ys = validYears(a); dropsShown = 0; gDrops.selectAll('*').interrupt().remove(); render(ys.includes(year) ? year : ys[0], { t: 300 }); },
      get year() { return year; },
    };
  }

  // ----- With WebGL: the 3D world is the clock; chapter 6 gets a control card -----
  function worldCard(el) {
    el.classList.add('world-card');
    el.innerHTML = `
      <div class="wc-panel">
        <div class="wc-top"><span class="wc-year" id="wc-year">2003</span><span class="wc-age" data-you-label>20–24-year-olds</span></div>
        <dl class="wc-stats">
          <div><dt>Socializing</dt><dd class="soc" id="wc-soc">–</dd></div>
          <div><dt>Lost since 2003–04</dt><dd class="soc" id="wc-lost">–</dd></div>
          <div><dt id="wc-alone-label">Waking time alone</dt><dd id="wc-alone">–</dd></div>
        </dl>
        <div class="clock-controls">
          <button type="button" id="clock-play">Play 2003 → 2025</button>
          <input type="range" id="clock-year" min="2003" max="2025" step="1" value="2003" aria-label="Year">
        </div>
        <p class="chart-howto">Press play, or drag the slider. The scale above is on the same year.</p>
        <p class="clock-note">The clock is one average day: each wedge's angle is exact, and the glowing one is socializing. Drips grow with the minutes lost. Figures walking alone match the share of waking time spent alone (BLS "who with" data, from 2010). No 2020 estimates.</p>
      </div>`;
    const q = s => el.querySelector(s);
    let timer = null;
    const fmt = m => (m >= 60 ? `${Math.floor(m / 60)}h ${String(Math.round(m % 60)).padStart(2, '0')}m` : `${Math.round(m)} min`);
    function show(y) {
      world.setYear(y);
      const r = world.readout();
      q('#wc-year').textContent = y;
      q('#clock-year').value = y;
      q('#wc-soc').textContent = r.soc != null ? `${Math.round(r.soc)} min/day` : '–';
      q('#wc-lost').textContent = y <= 2004 ? '–' : r.lost > 0.5 ? `−${Math.round(r.lost)} min/day` : 'about the same';
      q('#wc-alone-label').textContent = `Waking time alone, ages ${r.aloneBand}`;
      q('#wc-alone').textContent = r.aloneMin != null ? `${fmt(r.aloneMin)} · ${Math.round(r.aloneShare * 100)}%${r.aloneYear !== y ? ` (${r.aloneYear})` : ''}` : '–';
    }
    function stop() { if (timer) { clearInterval(timer); timer = null; } q('#clock-play').textContent = 'Play 2003 → 2025'; }
    function play() {
      stop();
      const ys = story.data.years.filter(y => y !== 2020);
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) { show(2025); return; }
      let i = 0; show(ys[0]);
      q('#clock-play').textContent = 'Pause';
      timer = setInterval(() => { i += 1; if (i >= ys.length) { stop(); return; } show(ys[i]); }, 420);
    }
    q('#clock-play').addEventListener('click', () => (timer ? stop() : play()));
    q('#clock-year').addEventListener('input', e => {
      stop();
      let y = +e.target.value;
      if (y === 2020) y = world.year < 2020 ? 2021 : 2019;
      show(y);
      story.setYear(y, 'clock');   // the lineup and the scale follow
    });
    show(2003);
    return { show, play, stop };
  }

  let hero, main;

  // Hero opener: a ~12-second title sequence that plays by itself.
  // A DAY → 24 HOURS → 1,440 MINUTES → the clock turns into view, only pink lit → AN HOUR → 60 MINUTES
  // → "Some of those minutes have gone missing" (one pink drop falls) → the title.
  // While it plays the page is locked at the top: each scroll (wheel, swipe, ↓/Space/PageDown, click)
  // moves it on one beat instead of skipping it, and normal scrolling returns once it ends.
  // Left alone it plays by itself. It plays once per visit; ↺ replays it.
  function heroOpener() {
    const box = document.querySelector('.opener');
    if (!box) return;
    const sub = box.querySelector('.op-sub'), word = box.querySelector('.op-word'), after = box.querySelector('.op-after');
    const fmt = n => Math.round(n).toLocaleString('en-US');
    let timers = [], raf = 0, playing = false, waiting = false;
    let beats = [], next = 0;   // the timeline: [{ t, fn }] in ms, and the index of the next beat to run
    let locked = false, unlockPending = false, gesture = 0;   // gesture: timer id while a swipe is still coasting
    const html = document.documentElement;
    function lock(on) { locked = on; unlockPending = false; html.classList.toggle('op-lock', on); }

    function say(text) {   // the small line above the big word: fades rather than snapping
      if (sub.textContent === text) return;
      sub.textContent = text;
      sub.classList.remove('swap'); void sub.offsetWidth; if (text) sub.classList.add('swap');
    }
    // Beside the clock, a long word shrinks to fit its column instead of running into the clock.
    function fit() {
      word.style.fontSize = '';
      if (box.classList.contains('center')) return;
      const max = innerWidth * 0.36, w = word.scrollWidth;   // the clock begins a little past 40% of the width
      if (w > max) word.style.fontSize = `${parseFloat(getComputedStyle(word).fontSize) * max / w}px`;
    }
    function show(text, { pink = false } = {}) {
      cancelAnimationFrame(raf);
      word.textContent = text; word.classList.toggle('soc', pink); fit();
      word.classList.remove('swap'); void word.offsetWidth; word.classList.add('swap');
    }
    function count(from, to, unit, ms, opts) {   // the number runs up, so it reads as the same amount in a new unit
      cancelAnimationFrame(raf);
      word.classList.toggle('soc', !!(opts && opts.pink));
      // Size the line once, for its final text, so the type never jumps while the number runs.
      const render = n => {
        const w = fmt(to).length;
        word.innerHTML = `<span class="op-lead-in">${(opts && opts.pre) || ''}<span class="op-num" style="min-width:${w}ch">${n}</span> </span><span class="op-keep">${n === '1' ? unit.replace(/S$/, '') : unit}</span><span class="op-tail"></span>`;
      };
      render(fmt(to)); if (!(opts && opts.keepSize)) fit();
      const t0 = performance.now();
      const tick = now => {
        const f = Math.min(1, (now - t0) / ms), e = 1 - (1 - f) ** 3;
        render(fmt(from + (to - from) * e));
        if (f < 1) raf = requestAnimationFrame(tick);
      };
      tick(t0);   // draw the first number now, so the old word never flashes
    }
    const at = (ms, fn) => beats.push({ t: ms, fn });
    // Run beat i now. Beats are scheduled from `base` (the time of the last beat run), so skipping ahead
    // shifts the rest of the timeline instead of letting the old timers fire on top of it.
    function runBeat(i) { next = i + 1; beats[i].fn(); }
    function schedule(base) {
      timers.forEach(clearTimeout); timers = [];
      for (let i = next; i < beats.length; i++) {
        const k = i;
        timers.push(setTimeout(() => { if (playing && next === k) runBeat(k); }, Math.max(0, beats[k].t - base)));
      }
    }
    // One step forward: the next beat, plus any that follow within 400ms (they belong to the same moment).
    function advance() {
      if (playing) {
        if (next >= beats.length) return;
        const T = beats[next].t;
        while (playing && next < beats.length && beats[next].t <= T + 400) runBeat(next);
        if (playing) schedule(beats[next - 1].t);
      } else if (waiting) drip();   // from the reveal, the next scroll brings the poster
    }

    // The list: a key beside the clock, each name with its slice's color, so the eye goes from word to slice.
    const LIST = [['Sleep', '600001'], ['Work', '600013'], ['TV', '600025'], ['School', '600016'], ['Chores', '600003'], ['Socializing', '600024']];
    const labelBox = box.querySelector('.op-labels');
    const pal = world.palette.act;
    labelBox.innerHTML = LIST.map(([w, code], i) => `<li style="--i:${i}"${code === '600024' ? ' class="soc"' : ''}><i style="background:${pal[code] || world.palette.social}"></i><span>${w}</span></li>`).join('');
    // A thin line runs from the current name to its slice, and that slice is the only one lit.
    const lead = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    lead.setAttribute('class', 'op-lead'); lead.innerHTML = '<line/><circle r="5"/>';
    box.appendChild(lead);
    let active = -1;
    function labelsOn(on) {
      labelBox.classList.toggle('on', on);
      if (!on) { active = -1; labelBox.querySelectorAll('li').forEach(li => li.classList.remove('seen', 'now')); lead.classList.remove('on'); }
    }
    function pick(i) {   // name i appears, its slice lights, the line points at it
      active = i;
      labelBox.querySelectorAll('li').forEach((li, k) => { li.classList.toggle('seen', k <= i); li.classList.toggle('now', k === i); });
      world.intro({ focus: LIST[i][1] }); lead.classList.add('on');
    }
    world.onFrame(() => {
      if (active < 0) return;
      const li = labelBox.children[active], p = world.slicePoint(LIST[active][1]);
      if (!li || !p) return;
      const r = li.getBoundingClientRect(), x1 = r.right + 18, y1 = r.top + r.height / 2;
      const l = lead.querySelector('line'), c = lead.querySelector('circle');
      l.setAttribute('x1', x1); l.setAttribute('y1', y1); l.setAttribute('x2', p.x); l.setAttribute('y2', p.y);
      c.setAttribute('cx', p.x); c.setAttribute('cy', p.y);
    });

    function promote() {
      const li = labelBox.lastElementChild, from = li.querySelector('span').getBoundingClientRect();
      active = -1; lead.classList.remove('on');
      say(''); labelsOn(false);
      // SOCIALIZING and ~60 MINUTES share one size, set by whichever is wider, so neither jumps nor crowds the clock.
      word.textContent = '~60 MINUTES'; fit(); const a = parseFloat(getComputedStyle(word).fontSize);
      show('SOCIALIZING', { pink: true }); word.classList.remove('swap');
      const b = parseFloat(getComputedStyle(word).fontSize);
      word.style.fontSize = `${Math.min(a, b)}px`;
      world.intro({ focus: true });
      if (story.reduceMotion) return;
      const to = word.getBoundingClientRect(), k = from.height / to.height;
      word.animate([{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${k})`, transformOrigin: '0 0' },
                    { transform: 'none', transformOrigin: '0 0' }], { duration: 900, easing: 'cubic-bezier(.4,0,.2,1)' });
    }

    // 1,440 MINUTES becomes WHERE DO THE MINUTES GO?: "MINUTES" stays and glides to its new place,
    // the number gives way to "WHERE DO THE" and "GO?" arrives after it.
    function morphToQuestion() {
      const keep = word.querySelector('.op-keep'), lead = word.querySelector('.op-lead-in'), tail = word.querySelector('.op-tail');
      if (!keep || story.reduceMotion) { box.classList.add('ask'); show('WHERE DO THE MINUTES GO?'); return; }
      cancelAnimationFrame(raf);
      const before = keep.getBoundingClientRect();
      lead.textContent = 'WHERE DO THE '; tail.textContent = ' GO?';
      box.classList.add('ask');
      const after = keep.getBoundingClientRect(), k = before.height / after.height;
      keep.animate([{ transform: `translate(${before.left - after.left}px, ${before.top - after.top}px) scale(${k})` }, { transform: 'none' }],
        { duration: 900, easing: 'cubic-bezier(.4,0,.2,1)' });
      [lead, tail].forEach((el, i) => el.animate([{ opacity: 0, filter: 'blur(8px)' }, { opacity: 0, offset: .35 }, { opacity: 1, filter: 'none' }],
        { duration: 900, delay: i * 120, easing: 'ease-out', fill: 'backwards' }));
    }

    // 1,440 specks, one per minute, lift off the question and blow right, toward where the clock is.
    const dustCanvas = box.querySelector('.op-dust');
    function dust() {
      if (story.reduceMotion) return;
      const c = dustCanvas, g = c.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
      c.width = innerWidth * dpr; c.height = innerHeight * dpr; g.scale(dpr, dpr);
      const r = word.getBoundingClientRect(), N = 1440;
      const pts = Array.from({ length: N }, (_, i) => ({
        x: r.left + Math.random() * r.width, y: r.top + Math.random() * r.height,
        vx: 60 + Math.random() * 220, vy: -20 - Math.random() * 60, delay: (i / N) * 1.6, s: .8 + Math.random() * 1.4,
      }));
      const t0 = performance.now();
      const step = now => {
        const t = (now - t0) / 1000;
        g.clearRect(0, 0, innerWidth, innerHeight);
        let alive = 0;
        pts.forEach(p => {
          const u = t - p.delay;
          if (u < 0) { alive++; return; }
          const a = Math.max(0, 1 - u / 2.2);
          if (a <= 0) return;
          alive++;
          g.fillStyle = `rgba(255,246,232,${(a * .85).toFixed(3)})`;
          g.fillRect(p.x + p.vx * u + 40 * u * u, p.y + p.vy * u + Math.sin(u * 3 + p.x) * 6, p.s, p.s);
        });
        if (alive && !box.classList.contains('done')) requestAnimationFrame(step); else g.clearRect(0, 0, innerWidth, innerHeight);
      };
      requestAnimationFrame(step);
    }
    // The reveal holds until the reader scrolls; the title comes with their scroll.
    function reveal() {
      timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(raf);
      playing = false;
      timers.push(setTimeout(() => { waiting = true; }, 900));   // so the gesture that skipped here doesn't also skip the reveal
      world.intro({ away: false, focus: true }); labelsOn(false);
      box.classList.remove('center'); box.classList.add('reveal');
      say('Today, some of those minutes');
      show('ARE MISSING.'); world.leak(true);
      word.innerHTML = 'ARE <span class="op-miss">' + [...'MISSING'].map(c => `<span>${c}</span>`).join('') + '</span>.';
      fit();
      after.textContent = '';
      // Hold on the reveal, then the word drips down into the poster by itself.
      timers.push(setTimeout(drip, story.reduceMotion ? 0 : 3400));
    }

    // MISSING slides and drips, letter by letter, from the reveal into the poster's heading.
    function drip() {
      if (box.classList.contains('done')) return;
      const src = [...word.querySelectorAll('.op-miss span')];
      const dst = [...box.querySelectorAll('.p-head span')];
      box.classList.add('dripping');
      finish();                                     // the poster starts fading in underneath
      if (story.reduceMotion || src.length !== dst.length) { box.classList.remove('dripping'); return; }
      const from = src.map(e => e.getBoundingClientRect()), to = dst.map(e => e.getBoundingClientRect());
      const cs = getComputedStyle(src[0]);
      const layer = document.createElement('div'); layer.className = 'op-drip'; document.body.appendChild(layer);
      let done = 0;
      src.forEach((e, i) => {
        const a = from[i], b = to[i], k = b.height / a.height;
        const c = document.createElement('span');
        c.textContent = e.textContent;
        Object.assign(c.style, { left: a.left + 'px', top: a.top + 'px', font: cs.font, color: cs.color, lineHeight: a.height + 'px' });
        layer.appendChild(c);
        const dx = b.left - a.left, dy = b.top - a.top, sag = 26 + (i % 3) * 14;
        c.animate([
          { transform: 'translate(0,0) scale(1,1)', color: '#fffaf2' },
          { transform: `translate(0,${sag}px) scale(.92,1.35)`, color: '#fffaf2', offset: .3 },             // the drip: it stretches and sags
          { transform: `translate(${dx * .5}px,${dy * .6 + sag}px) scale(${(1 + k) / 2},${(1 + k) / 2 * 1.1})`, offset: .65 },
          { transform: `translate(${dx}px,${dy}px) scale(${k},${k})`, color: '#23201f' },
        ], { duration: 1500, delay: i * 90, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' }).onfinish = () => {
          if (++done === src.length) { box.classList.remove('dripping'); setTimeout(() => layer.remove(), 60); }
        };
      });
    }
    function finish() {
      timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(raf); playing = false; waiting = false;
      world.intro({ away: false, focus: false, labels: false }); world.leak(true);   // the poster screen: a clean face, no labels
      box.classList.remove('center', 'reveal'); box.classList.add('done');
      try { sessionStorage.setItem('opener-seen', '1'); } catch (e) { /* private mode */ }
      // Scrolling comes back, but not mid-swipe: a trackpad's coasting would otherwise fling the page.
      if (locked) { if (gesture) unlockPending = true; else lock(false); }
    }
    function play() {
      playing = true; waiting = false; box.classList.remove('done', 'reveal', 'ask'); box.classList.add('center');
      say(''); after.textContent = ''; word.textContent = ''; labelsOn(false);
      world.leak(false); world.intro({ away: true, focus: false, snap: true, labels: false });
      scrollTo(0, 0); lock(true);
      beats = []; next = 0;
      at(300,   () => show('A DAY'));
      at(1800,  () => { show('24 HOURS'); count(1, 24, 'HOURS', 700); });
      at(3300,  () => { show('1,440 MINUTES'); count(24, 1440, 'MINUTES', 900); });
      // Bridge: the clock turns into view and the same big type names where the minutes go, one slice lit at a time.
      at(4900,  () => { morphToQuestion(); dust(); });   // still on the empty desert; the minutes blow away toward the clock
      at(6900,  () => { box.classList.remove('center', 'ask'); word.textContent = ''; world.intro({ away: false, focus: false }); });
      // Each slice lights as it's named, long enough to read the word and find the slice.
      // The list, all at once: each name sits on its own slice of the clock. Then only socializing stays.
      at(7900,  () => { say('They go to'); labelsOn(true); });
      LIST.forEach((_, i) => at(8000 + i * 1100, () => pick(i)));
      // Socializing joins the list last, then lifts out of it and becomes the big word: the one this is about.
      const t = 8000 + LIST.length * 1100 + 400;   // 15000
      at(t, promote);
      at(t + 1500,  () => { say('~20 years ago, that was'); word.classList.remove('swap'); count(1, 60, 'MINUTES', 1000, { pink: true, pre: '~', keepSize: true }); /* same size as SOCIALIZING, so the line doesn't shrink */ word.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease-out' }); });
      // The reveal: clear the stage, set it up, then land it with the first drop.
      at(t + 4500,  () => { say(''); word.textContent = ''; word.classList.remove('soc'); });
      at(t + 5100,  () => { say('Today, some of those minutes'); });
      at(t + 6300,  reveal);
      schedule(0);
    }

    // Labels come back once the hero is gone, for the chapters that read the clock.
    new IntersectionObserver(([e]) => world.intro({ labels: e.intersectionRatio < 0.2 }), { threshold: [0, 0.2, 1] })
      .observe(document.getElementById('hero'));

    // Scroll input while locked steps the sequence instead of moving the page.
    // A swipe and its coasting count as one gesture (it ends after 250ms of quiet); a long, continuous
    // scroll still moves on, one beat every 900ms.
    let lastStep = 0, touchY = null;
    function nudge() {
      const now = performance.now();
      if (!gesture || now - lastStep > 900) { lastStep = now; advance(); }
      clearTimeout(gesture);
      gesture = setTimeout(() => { gesture = 0; if (unlockPending) lock(false); }, 250);
    }
    addEventListener('wheel', e => {
      if (!locked) return;
      e.preventDefault();
      if (e.deltaY > 0) nudge();
    }, { passive: false });
    addEventListener('touchstart', e => { if (locked) touchY = e.touches[0].clientY; }, { passive: true });
    addEventListener('touchmove', e => {
      if (!locked) return;
      e.preventDefault();
      if (touchY != null && touchY - e.touches[0].clientY > 40) { touchY = null; nudge(); }   // a swipe up = scrolling down
    }, { passive: false });
    addEventListener('touchend', () => { touchY = null; if (unlockPending && !gesture) lock(false); }, { passive: true });
    addEventListener('keydown', e => {
      if (!locked || (e.target.closest && e.target.closest('button, a, select, input, textarea'))) return;
      if (['ArrowDown', 'PageDown', ' ', 'Spacebar', 'Enter'].includes(e.key)) { e.preventDefault(); advance(); }
      else if (['ArrowUp', 'PageUp', 'Home', 'End'].includes(e.key)) e.preventDefault();
    });
    addEventListener('pointerdown', e => {
      if (!locked || e.pointerType === 'touch') return;   // a touch is handled as a swipe above
      if (e.target.closest && e.target.closest('.op-replay, a, button, select, input')) return;
      advance();
    });
    // Fallback, if something scrolled the page anyway (e.g. a scrollbar drag before the lock took).
    addEventListener('scroll', () => { if (waiting && scrollY > 30) finish(); }, { passive: true });
    document.querySelector('.op-replay').addEventListener('click', play);

    let seen = false;
    try { seen = sessionStorage.getItem('opener-seen') === '1'; } catch (e) { /* private mode */ }
    if (story.reduceMotion || seen || scrollY > innerHeight * 0.3) finish(); else play();
  }
  const useWorld = () => !!window.world;

  // Back in the hero, the clock is 2003 again, whatever the verdict left it at.
  if (window.IntersectionObserver) addEventListener('DOMContentLoaded', () => {
    const h = document.getElementById('hero');
    if (h) new IntersectionObserver(([e]) => { if (e.isIntersecting && window.world) world.setYear(2003); }).observe(h);
  });

  story.chapter('hero', {
    init(el) {
      if (useWorld()) { world.init(); world.setAge(story.you); heroOpener(); return; }
      hero = makeClock(el, { interactive: false }); hero.render(2003, { t: 0 });
    },
    age(code) {
      if (useWorld()) { world.setAge(code); main?.show?.(world.year); return; }
      hero?.setAge(code); hero?.render(2003, { t: 300 });
    },
  });

  story.chapter('clock', {
    init(el) {
      // The verdict returns to the desert clock itself (no card): the camera's 'verdict' shot frames it.
      if (useWorld()) { world.init(); world.setAge(story.you); main = { show() {}, play() {}, stop() {} }; return; }
      main = makeClock(el, { interactive: true }); main.render(2003, { t: 0 });
    },
    step(n, dir) {
      if (!main) return;
      if (useWorld()) {
        // "Nobody stole it" over the 2003 clock; "It's still there" turns it to today, only the pink lit.
        world.leak(false);
        world.setYear(n >= 2 ? 2025 : 2003);
        world.intro({ focus: n >= 2 ? true : false, labels: false });
        return;
      }
      if (n === 0) { main.stop(); main.render(2003, { t: 400 }); }
      if (n === 1 && dir === 'down') main.play();
      if (n === 2 && main.year < 2025) { main.stop(); main.render(2025, { t: 600, drip: true }); }
    },
    age(code) { if (!useWorld()) main?.setAge(code); },
    // Another chapter moved the shared year (the lineup or the scale).
    year(y) {
      if (!main) return;
      if (useWorld()) { main.stop(); main.show(y); }
      else { main.stop(); main.render(y, { t: 300 }); }
    },
  });
})();
