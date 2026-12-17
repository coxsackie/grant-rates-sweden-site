  // 3. The money
  LX.bn = (x) => LX.loc[LX.lang()].format(',.1f')(x);
  // Fixed 2025 prices: CPI as annual mean; later years use the latest full year
  LX.kpiFactor = () => {
    const rows = LX.rows('funds_time');
    if (!rows) return null;
    const kpi = new Map(rows.filter((r) => r.matt === 'kpi').map((r) => [+r.ar, LX.num(r.lopande)]));
    const last = kpi.get(d3.max([...kpi.keys()]));
    return (y) => kpi.get(2025) / (kpi.get(+y) || last);
  };
  // The one filter besides funder that the funds_filter rows can follow (null if several are chosen)
  LX.oneFilter = () => {
    const p = LX.p();
    const set = [['larosate', p.uni], ['kon', p.kon], p.grp !== '*' ? ['grupp', p.grp] : ['omrade', p.omr]].filter(([, v]) => v !== '*');
    return set.length > 1 ? null : set.length ? { dim: set[0][0], varde: set[0][1] } : { dim: '*', varde: '*' };
  };
  const tooMany = (el) => LX.empty(el, 'Det här diagrammet kan följa ett filter i taget utöver finansiär: lärosäte, kön eller forskningsområde/ämnesgrupp. Välj bort något.',
    'This chart can follow one filter at a time besides funder: university, sex or research area/subject group. Clear one of them.');
  const fundsTime = (matt) => {
    if (matt === 'committed') {
      // From the cube, so it follows every filter; amounts resting on fewer than 5 grants are left out
      const k = LX.kpiFactor();
      if (!LX.index() || !k) return null;
      const fast = LX.p().pris !== 'lopande';
      return (f, y) => {
        const r = LX.m(LX.get(LX.where({ finansiar: f, ar: String(y) })));
        return r && r.msek != null && !isNaN(r.msek) ? r.msek * (fast ? k(y) : 1) : undefined;
      };
    }
    const rows = LX.rows('funds_filter');
    if (!rows) return null;
    const o = LX.oneFilter();
    if (!o) return 'many';
    const kol = LX.p().pris === 'lopande' ? 'lopande' : 'fast';
    const m = new Map(rows.filter((r) => r.matt === matt && r.dim === o.dim && String(r.varde) === o.varde).map((r) => [r.finansiar + '|' + r.ar, LX.num(r[kol])]));
    return (f, y) => m.get(f + '|' + y);
  };
  const fundsStack = (matt, years) => (el) => {
    const v = fundsTime(matt);
    if (!v) { el.replaceChildren(); return; }
    if (v === 'many') return tooMany(el);
    if (!years().some((y) => LX.fins().some((f) => v(f, y)))) return LX.empty(el, 'För få beviljade bidrag med belopp i det här urvalet.', 'Too few granted grants with amounts in this selection.');
    // Billions for large selections, millions for small ones (one university, one subject group)
    const max = d3.max(years(), (y) => d3.sum(LX.fins(), (f) => v(f, y) || 0));
    const bn = max >= 2000;
    LX.stackChart(el, years(), LX.fins(), (f, y) => (v(f, y) || 0) / (bn ? 1000 : 1), LX.finColor,
      { yFmt: (x) => (bn ? LX.bn(x) : LX.int(x)), tipFmt: (x) => (bn ? LX.bn(x) + LX.t(' mdkr', ' bn SEK') : LX.int(x) + LX.t(' mnkr', ' m SEK')), label: (f) => LX.FIN_NAME[f] });
    const u = document.createElement('p');
    u.className = 'note lx-smallnote';
    u.textContent = bn ? LX.t('Miljarder kronor.', 'SEK billions.') : LX.t('Miljoner kronor.', 'SEK millions.');
    el.prepend(u);
  };
  dash.draw('f_committed', fundsStack('committed', () => d3.range(LX.Y0, LX.Y1() + 1)));
  dash.draw('f_paid', fundsStack('paid', () => d3.range(LX.Y0, LX.FULL() + 1)));
  const grantLines = (matt, kol) => (el) => {
    const rows = LX.rows('funds_filter');
    if (!rows) { el.replaceChildren(); return; }
    const o = LX.oneFilter();
    if (!o) return tooMany(el);
    const k = kol || (LX.p().pris === 'lopande' ? 'lopande' : 'fast');
    const series = LX.fins().map((f) => ({
      key: f, label: LX.FIN_NAME[f], color: LX.finColor(f),
      points: rows.filter((r) => r.matt === matt && r.dim === o.dim && String(r.varde) === o.varde && r.finansiar === f && LX.num(r[k]) != null)
        .map((r) => ({ x: +r.ar, y: LX.num(r[k]), n: LX.num(r.n) })),
    }));
    LX.lineChart(el, series, { yFmt: (v) => LX.loc[LX.lang()].format(',.1f')(v), band: false, zero: true });
    LX.smallNote(el, LX.lineGaps(series));
  };
  dash.draw('f_grant', grantLines('median_grant'));
  dash.draw('f_grant_year', grantLines('median_grant_year'));

  // Funds against prices: three-year moving averages (big calls come every other year), indexed to 2017–2019 = 100
  const indexSeries = () => {
    const rows = LX.rows('funds_time');
    if (!rows || !LX.index()) return null;
    const fins = LX.fins();
    const msek = (f, y) => { const r = LX.m(LX.get(LX.where({ finansiar: f, ar: String(y) }))); return r && r.msek != null && !isNaN(r.msek) ? r.msek : 0; };
    const funds = new Map(d3.range(2017, LX.FULL() + 1).map((y) => [y, d3.sum(fins, (f) => msek(f, y))]));
    const kpi = new Map(rows.filter((r) => r.matt === 'kpi').map((r) => [+r.ar, LX.num(r.lopande)]));
    const mv = (m, y) => d3.mean([y - 2, y - 1, y], (t) => m.get(t));
    const yrs = d3.range(2019, LX.FULL() + 1).filter((y) => [y - 2, y - 1, y].every((t) => funds.get(t) > 0 && kpi.get(t)));
    if (!yrs.length) return null;
    const f0 = mv(funds, 2019), k0 = mv(kpi, 2019);
    return {
      funds: yrs.map((y) => ({ x: y, y: (mv(funds, y) / f0) * 100 })),
      kpi: yrs.map((y) => ({ x: y, y: (mv(kpi, y) / k0) * 100 })),
    };
  };
  dash.draw('f_index', (el) => {
    const s = indexSeries();
    if (!s) return LX.empty(el, 'För få beviljade bidrag med belopp i det här urvalet.', 'Too few granted grants with amounts in this selection.');
    LX.lineChart(el, [
      { key: 'funds', label: LX.t('Beviljade medel', 'Funds granted'), color: dash.colors[0], points: s.funds },
      { key: 'kpi', label: LX.t('Priser (KPI)', 'Prices (CPI)'), color: 'var(--cds-chart-muted)', dash: true, points: s.kpi },
    ], { yFmt: (v) => LX.int(v), band: false, refY: 100 });
  });
  // Where the money goes: 20 universities, share per funder (or amount for one funder)
  const uniMix = () => {
    const rows = LX.rows('funds');
    if (!rows) return null;
    const fins = LX.fins();
    const m = d3.rollup(rows.filter((r) => fins.includes(r.finansiar) && LX.isUni(r.larosate)), (v) => d3.sum(v, (r) => LX.num(r.msek) || 0), (r) => r.larosate, (r) => r.finansiar);
    return [...m].map(([u, byF]) => ({ u, byF, tot: d3.sum([...byF.values()]) })).sort((a, b) => b.tot - a.tot).slice(0, 20);
  };
  dash.draw('uni_mix', (el) => {
    const data = uniMix();
    el.replaceChildren();
    if (!data) return;
    const fins = LX.fins();
    const share = fins.length > 1;
    const W = Math.max(280, el.clientWidth), rowH = 22, H = data.length * rowH + 30;
    const svg = d3.select(el).append('svg').attr('width', '100%').attr('viewBox', `0 0 ${W} ${H}`);
    const labW = Math.min(W * 0.42, Math.max(...data.map((d) => LX.textWidth(svg, d.u))) + 10);
    const totW = Math.max(...data.map((d) => LX.textWidth(svg, LX.msek(d.tot)))) + 10;
    const x = d3.scaleLinear([0, share ? 1 : d3.max(data, (d) => d.tot)], [labW, W - totW - 4]);
    const tip = LX.tip(el);
    data.forEach((d, i) => {
      const y = 4 + i * rowH;
      svg.append('text').attr('x', labW - 8).attr('y', y + rowH / 2 + 4).attr('text-anchor', 'end').text(d.u);
      let acc = 0;
      for (const f of fins) {
        const v = d.byF.get(f) || 0;
        const w = share ? v / d.tot : v;
        svg.append('rect').attr('x', x(acc)).attr('y', y + 3).attr('height', rowH - 6).attr('width', Math.max(0, x(acc + w) - x(acc) - (share ? 1 : 0)))
          .attr('fill', LX.finColor(f))
          .on('pointermove', (event) => tip.show(event, [d.u, ...fins.map((g) => `${LX.FIN_NAME[g]}: ${LX.msek(d.byF.get(g) || 0)} (${LX.pct((d.byF.get(g) || 0) / d.tot, 0)})`)]))
          .on('pointerleave', () => tip.hide());
        acc += w;
      }
      svg.append('text').attr('x', W - 2).attr('y', y + rowH / 2 + 4).attr('text-anchor', 'end').text(LX.msek(d.tot));
    });
    LX.clean(svg.append('g').attr('transform', `translate(0,${H - 24})`).call(d3.axisBottom(x).ticks(5).tickFormat(share ? (v) => LX.pct(v, 0) : (v) => LX.msek(v)).tickSize(0).tickPadding(8)))
      .call((g) => g.select('.domain').attr('stroke', 'var(--cds-chart-axis)'));
  });
  dash.draw('uni_mix_legend', (el) => {
    if (!LX.rows('funds')) { el.replaceChildren(); return; }
    el.replaceChildren(...LX.fins().map((f) => {
      const s = document.createElement('span');
      const i = document.createElement('i');
      i.style.background = LX.finColor(f);
      s.append(i, document.createTextNode(LX.FIN_NAME[f]));
      return s;
    }));
  });
