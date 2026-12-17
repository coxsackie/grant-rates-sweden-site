  // 6. About the data: calls with an outline stage that is missing from the open data
  dash.draw('twostage', (tbody) => {
    const rows = LX.rows('calls');
    if (!rows) { tbody.replaceChildren(); return; }
    const num = (v) => (v == null || v === '' ? null : Number(v));
    const t = rows.filter((r) => num(r.tvasteg) === 1).sort((a, b) => String(a.finansiar).localeCompare(b.finansiar)
      || String(a.utlysning).replace(/ 20\d\d.*/, '').localeCompare(String(b.utlysning).replace(/ 20\d\d.*/, ''), 'sv') || a.ar - b.ar);
    tbody.replaceChildren(...t.map((r) => {
      const tr = document.createElement('tr');
      tr.dataset.key = [r.finansiar, r.ar, r.utlysning].map(encodeURIComponent).join(',');
      const s = num(r.skiss);
      const hl = num(r.skiss_harledd) === 1;
      [LX.FIN_NAME[r.finansiar], r.ar, r.utlysning, s ? (hl ? '≈ ' : '') + LX.int(s) : '–', LX.int(num(r.beslutade)), LX.int(num(r.beviljade)),
        LX.pct(num(r.beviljade) / num(r.beslutade)), s ? LX.pct(num(r.skiss_beviljade) / s) : '–'].forEach((c, i) => {
        const td = document.createElement('td');
        td.textContent = c;
        if (i >= 3) td.className = 'num';
        tr.appendChild(td);
      });
      const td = document.createElement('td');
      if (String(r.skiss_kalla).startsWith('https://')) {
        const a = document.createElement('a');
        a.href = r.skiss_kalla; a.target = '_blank'; a.rel = 'noopener';
        a.textContent = /\.pdf$/.test(r.skiss_kalla) ? LX.t('Årsredovisning', 'Annual report') : 'vr.se';
        td.append(a);
      }
      tr.appendChild(td);
      return tr;
    }));
  });

  // Codebook
  dash.draw('codebook', (tbody) => {
    const rows = LX.rows('codebook');
    if (!rows) { tbody.replaceChildren(); return; }
    tbody.replaceChildren(...rows.map((r) => {
      const tr = document.createElement('tr');
      tr.dataset.key = [r.fil, r.kolumn].map(encodeURIComponent).join(',');
      for (const c of [r.fil, r.kolumn, LX.lang() === 'en' ? r.description : r.beskrivning]) {
        const td = document.createElement('td');
        td.textContent = c;
        tr.appendChild(td);
      }
      return tr;
    }));
  });

  // Dates, years and shares in the static text, from facts.csv. The language comes from the
  // surrounding .sv or .en span, so both versions are right whichever is shown.
  dash.draw('meta', (el) => {
    const m = LX.meta();
    if (!m) { el.textContent = '—'; return; }
    const en = !!el.closest('.en');
    const mon = (i) => LX.MONTHS[en ? 'en' : 'sv'][i];
    const date = (iso) => { const [y, mo, d] = String(iso).split('-').map(Number); return `${d} ${mon(mo - 1)} ${y}`; };
    const pct = (x, d) => LX.loc[en ? 'en' : 'sv'].format(`.${d}f`)(+x * 100) + ' %';
    const y1 = LX.Y1(), full = LX.FULL();
    const texts = {
      period: en ? `2016 to ${date(m.sista_beslut)}` : `2016 till ${date(m.sista_beslut)}`,
      full: String(full),
      partial: y1 > full ? (en ? `${y1} covers decisions up to ${date(m.sista_beslut)}.` : `${y1} omfattar beslut till och med ${date(m.sista_beslut)}.`) : '',
      hamtad: date(m.hamtad),
      pct_ssif: pct(m.andel_amnen_ssif2011, 0),
      pct_utan_grupp: pct(m.andel_amnen_utan_grupp, 1),
      pct_org: pct(m.andel_formas_utan_organisation, 0),
      pct_belopp: pct(m.andel_formas_beviljade_utan_belopp, 0),
    };
    el.textContent = texts[el.dataset.k] ?? '—';
  });

  // Open the tab named in the link
  const named = location.hash.slice(1);
  if (LX.TABS.includes(named)) dash.setParams({ tab: named });
