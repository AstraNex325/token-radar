// Token Radar dashboard: a static page, no network. It reads window.RADAR
// (written by main.ts from the same board.json the gate checks) and renders
// the board, one detail view per protocol, the live-token view and the
// method. State lives in the URL hash, so each view has its own address:
//   #/                 the board
//   #/board?category=Dexs&chain=Ethereum&watchlist=1&q=...&sort=tvl&page=2
//   #/protocol/<slug>  one protocol's detail view
//   #/live              live tokens, the comparables
//   #/method            how the value is worked out, with a live sandbox
(function () {
  'use strict';
  var D = window.RADAR;
  var view = document.getElementById('view');
  var PAGE_SIZE = 25;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  function money(v) {
    if (v === null || v === undefined) return 'n/a';
    if (v >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B';
    if (v >= 1e6) return '$' + (v / 1e6).toFixed(1) + 'M';
    if (v >= 1e3) return '$' + (v / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(v);
  }
  function moneyFull(v) {
    return '$' + Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function pct(v) {
    if (v === null || v === undefined) return 'n/a';
    var s = (v > 0 ? '+' : '') + v.toFixed(1) + '%';
    return s;
  }
  function ageText(days) {
    if (days === null || days === undefined) return 'unknown';
    return days + ' days';
  }
  function esc(s) { return s; }

  function setNav(route) {
    var links = document.querySelectorAll('[data-nav]');
    for (var i = 0; i < links.length; i++) {
      var a = links[i];
      if (a.getAttribute('data-nav') === route) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
  }

  function parseHash() {
    var raw = window.location.hash.replace(/^#\/?/, '');
    var parts = raw.split('?');
    var route = parts[0] || '';
    var q = {};
    if (parts[1]) {
      var pairs = parts[1].split('&');
      for (var i = 0; i < pairs.length; i++) {
        var kv = pairs[i].split('=');
        if (kv[0]) q[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || '');
      }
    }
    return { route: route, q: q };
  }

  function boardHash(state) {
    var p = [];
    if (state.category) p.push('category=' + encodeURIComponent(state.category));
    if (state.chain) p.push('chain=' + encodeURIComponent(state.chain));
    if (state.watchlist) p.push('watchlist=1');
    if (state.minTvl) p.push('minTvl=' + state.minTvl);
    if (state.q) p.push('q=' + encodeURIComponent(state.q));
    if (state.sort && state.sort !== 'rank') p.push('sort=' + state.sort);
    if (state.page > 1) p.push('page=' + state.page);
    return '#/board' + (p.length ? '?' + p.join('&') : '');
  }

  function unique(values) {
    var seen = {};
    var out = [];
    for (var i = 0; i < values.length; i++) {
      var v = values[i];
      if (v === null || v === undefined || v === '') continue;
      if (!seen[v]) { seen[v] = true; out.push(v); }
    }
    return out.sort();
  }

  function filteredRows(state) {
    var rows = D.rows.filter(function (r) {
      if (state.watchlist && !r.watchlist) return false;
      if (state.category && r.category !== state.category) return false;
      if (state.chain && r.chains.indexOf(state.chain) < 0) return false;
      if (state.minTvl && r.tvl_usd < state.minTvl) return false;
      if (state.q) {
        var needle = state.q.toLowerCase();
        if ((r.name + ' ' + r.slug + ' ' + (r.category || '')).toLowerCase().indexOf(needle) < 0) return false;
      }
      return true;
    });
    var sort = state.sort || 'rank';
    var by = {
      rank: function (a, b) { return a.rank - b.rank; },
      implied: function (a, b) { return b.implied_value_usd - a.implied_value_usd; },
      tvl: function (a, b) { return b.tvl_usd - a.tvl_usd; },
      growth: function (a, b) { return (b.change_7d || 0) - (a.change_7d || 0); },
      age: function (a, b) { return (b.age_days || 0) - (a.age_days || 0); },
      name: function (a, b) { return a.name < b.name ? -1 : 1; },
    };
    rows.sort(by[sort] || by.rank);
    return rows;
  }

  function statCard(value, label) {
    var d = el('div', 'stat');
    d.appendChild(el('b', null, value));
    d.appendChild(el('span', null, label));
    return d;
  }

  function renderBoard(state) {
    setNav('board');
    view.textContent = '';
    var stats = el('div', 'stats');
    stats.appendChild(statCard(String(D.board_size), 'pre-token protocols ranked'));
    stats.appendChild(statCard(D.watchlist_size + ' / ' + D.watchlist_size, 'watchlist covered'));
    stats.appendChild(statCard(String(D.early_size), 'early finds beyond the watchlist'));
    stats.appendChild(statCard(money(D.rows[0] ? D.rows[0].implied_value_usd : 0), 'top implied value'));
    view.appendChild(stats);

    var controls = el('div', 'controls');
    var qLabel = el('label', null, 'Search');
    var qInput = document.createElement('input');
    qInput.type = 'search';
    qInput.placeholder = 'Name, slug or category';
    qInput.value = state.q || '';
    qLabel.appendChild(qInput);
    controls.appendChild(qLabel);

    var catLabel = el('label', null, 'Category');
    var catSel = document.createElement('select');
    catSel.appendChild(new Option('All categories', ''));
    unique(D.rows.map(function (r) { return r.category; })).forEach(function (c) {
      catSel.appendChild(new Option(c, c));
    });
    catSel.value = state.category || '';
    catLabel.appendChild(catSel);
    controls.appendChild(catLabel);

    var chainLabel = el('label', null, 'Chain');
    var chainSel = document.createElement('select');
    chainSel.appendChild(new Option('All chains', ''));
    unique(D.rows.reduce(function (acc, r) { return acc.concat(r.chains); }, [])).forEach(function (c) {
      chainSel.appendChild(new Option(c, c));
    });
    chainSel.value = state.chain || '';
    chainLabel.appendChild(chainSel);
    controls.appendChild(chainLabel);

    var tvlLabel = el('label', null, 'Min TVL');
    var tvlSel = document.createElement('select');
    [['', 'Any'], ['5000000', '$5M'], ['50000000', '$50M'], ['100000000', '$100M'], ['1000000000', '$1B']].forEach(function (o) {
      tvlSel.appendChild(new Option(o[1], o[0]));
    });
    tvlSel.value = state.minTvl ? String(state.minTvl) : '';
    tvlLabel.appendChild(tvlSel);
    controls.appendChild(tvlLabel);

    var sortLabel = el('label', null, 'Sort by');
    var sortSel = document.createElement('select');
    [['rank', 'Rank'], ['implied', 'Implied value'], ['tvl', 'TVL'], ['growth', '7-day growth'], ['age', 'Age'], ['name', 'Name']].forEach(function (o) {
      sortSel.appendChild(new Option(o[1], o[0]));
    });
    sortSel.value = state.sort || 'rank';
    sortLabel.appendChild(sortSel);
    controls.appendChild(sortLabel);

    var watchLabel = el('label', 'check');
    var watchBox = document.createElement('input');
    watchBox.type = 'checkbox';
    watchBox.checked = !!state.watchlist;
    watchLabel.appendChild(watchBox);
    watchLabel.appendChild(document.createTextNode(' Watchlist only'));
    controls.appendChild(watchLabel);
    view.appendChild(controls);

    function readState() {
      return {
        q: qInput.value.trim(),
        category: catSel.value,
        chain: chainSel.value,
        minTvl: tvlSel.value ? Number(tvlSel.value) : 0,
        sort: sortSel.value,
        watchlist: watchBox.checked,
        page: 1,
      };
    }
    function go(next) {
      window.location.hash = boardHash(next);
    }
    qInput.addEventListener('input', function () { go(readState()); });
    catSel.addEventListener('change', function () { go(readState()); });
    chainSel.addEventListener('change', function () { go(readState()); });
    tvlSel.addEventListener('change', function () { go(readState()); });
    sortSel.addEventListener('change', function () { go(readState()); });
    watchBox.addEventListener('change', function () { go(readState()); });

    var rows = filteredRows(state);
    var count = el('p', 'count');
    count.appendChild(document.createTextNode('Showing '));
    count.appendChild(el('b', null, String(rows.length)));
    count.appendChild(document.createTextNode(' of ' + D.board_size + ' ranked protocols. Click a row for its detail view and farm plan.'));
    view.appendChild(count);

    var pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    var page = Math.min(Math.max(state.page || 1, 1), pages);
    var slice = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    var table = el('table');
    var thead = el('thead');
    var hr = el('tr');
    ['Rank', 'Protocol', 'Category', 'Chains', 'TVL', '7d', 'Age', 'Implied value'].forEach(function (h, i) {
      var th = el('th', i >= 4 ? 'num' : null, h);
      hr.appendChild(th);
    });
    thead.appendChild(hr);
    table.appendChild(thead);
    var tbody = el('tbody');
    slice.forEach(function (r) {
      var tr = el('tr');
      tr.appendChild(el('td', 'num', '#' + r.rank));
      var nameTd = el('td');
      nameTd.appendChild(document.createTextNode(r.name));
      var badge = el('span', 'badge ' + (r.watchlist ? 'watch' : 'early'), r.watchlist ? 'WATCHLIST' : 'EARLY');
      nameTd.appendChild(badge);
      nameTd.appendChild(el('span', 'slug', r.slug));
      tr.appendChild(nameTd);
      tr.appendChild(el('td', null, r.category || '—'));
      tr.appendChild(el('td', null, r.chains.slice(0, 3).join(', ') + (r.chains.length > 3 ? ' +' + (r.chains.length - 3) : '')));
      tr.appendChild(el('td', 'num', money(r.tvl_usd)));
      var ch = el('td', 'num ' + ((r.change_7d || 0) >= 0 ? 'up' : 'down'), pct(r.change_7d));
      tr.appendChild(ch);
      tr.appendChild(el('td', 'num', ageText(r.age_days)));
      tr.appendChild(el('td', 'num', money(r.implied_value_usd)));
      tr.addEventListener('click', function () { window.location.hash = '#/protocol/' + r.slug; });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    view.appendChild(table);

    var pager = el('div', 'pager');
    var prev = el('button', null, '← Previous');
    prev.disabled = page <= 1;
    prev.addEventListener('click', function () {
      var s = readState(); s.page = page - 1; go(s);
    });
    var next = el('button', null, 'Next →');
    next.disabled = page >= pages;
    next.addEventListener('click', function () {
      var s = readState(); s.page = page + 1; go(s);
    });
    pager.appendChild(prev);
    pager.appendChild(el('span', null, 'Page ' + page + ' of ' + pages));
    pager.appendChild(next);
    view.appendChild(pager);
  }

  function barRow(label, value, max, cls) {
    var row = el('div', 'bar-row');
    row.appendChild(el('span', null, label));
    var bar = el('div', 'bar');
    var fill = el('i', cls || null);
    fill.style.width = Math.max(2, Math.min(100, (value / max) * 100)) + '%';
    bar.appendChild(fill);
    row.appendChild(bar);
    row.appendChild(el('span', 'v', String(value)));
    return row;
  }

  function renderDetail(slug) {
    var r = null;
    for (var i = 0; i < D.rows.length; i++) if (D.rows[i].slug === slug) { r = D.rows[i]; break; }
    view.textContent = '';
    if (!r) {
      view.appendChild(el('p', null, 'No ranked protocol has that slug.'));
      var back = el('a', 'back', '← Back to the board');
      back.href = '#/';
      view.appendChild(back);
      return;
    }
    setNav('board');
    var box = el('div', 'detail');
    var backLink = el('a', 'back', '← Back to the board');
    backLink.href = '#/';
    box.appendChild(backLink);
    var h = el('h2', null, '#' + r.rank + '  ' + r.name);
    box.appendChild(h);
    var sub = el('p', 'sub');
    sub.appendChild(document.createTextNode((r.category || 'Uncategorized') + ' · ' + r.chains.join(', ') + ' · ' + r.slug + ' · '));
    sub.appendChild(el('b', null, r.watchlist ? 'on the watchlist' : 'early find beyond the watchlist'));
    box.appendChild(sub);

    var stats = el('div', 'stats');
    stats.appendChild(statCard(moneyFull(r.implied_value_usd), 'implied value'));
    stats.appendChild(statCard(money(r.tvl_usd), 'TVL'));
    stats.appendChild(statCard(pct(r.change_7d), 'TVL change, 7 days'));
    stats.appendChild(statCard(ageText(r.age_days), 'tracked for'));
    box.appendChild(stats);

    var grid = el('div', 'grid2');
    var modelCard = el('div', 'card');
    modelCard.appendChild(el('h3', null, 'How the value is worked out'));
    var formula = el('p', 'formula');
    formula.textContent = money(r.tvl_usd) + ' TVL × ' + r.category_multiple.toFixed(3) + ' (' + (r.category || 'Uncategorized') +
      ' multiple) × ' + r.growth_multiplier.toFixed(3) + ' (growth) × ' + r.maturity_multiplier.toFixed(3) +
      ' (maturity) × ' + r.breadth_multiplier.toFixed(2) + ' (breadth) = ' + moneyFull(r.implied_value_usd);
    modelCard.appendChild(formula);
    modelCard.appendChild(barRow('Category multiple', r.category_multiple.toFixed(3), 1, 'amber'));
    modelCard.appendChild(barRow('Growth multiplier', r.growth_multiplier.toFixed(3), 1.6));
    modelCard.appendChild(barRow('Maturity multiplier', r.maturity_multiplier.toFixed(3), 1));
    modelCard.appendChild(barRow('Breadth multiplier', r.breadth_multiplier.toFixed(2), 1.2));
    var note = el('p', null, 'The category multiple is the median market-cap / TVL of ' +
      (r.comps_n > 0 ? r.comps_n + ' live-token ' + (r.category || '') + ' protocols' : 'all live-token protocols') +
      ' in this snapshot — the market’s own pricing, not a list of names. The protocol records no token: ' +
      'its CoinGecko id, symbol and market cap are all empty in the snapshot.');
    modelCard.appendChild(note);
    grid.appendChild(modelCard);

    var farmCard = el('div', 'card');
    farmCard.appendChild(el('h3', null, 'Farm plan — seven steps'));
    var ol = el('ol', 'farm');
    r.farm_steps.forEach(function (s) { ol.appendChild(el('li', null, s)); });
    farmCard.appendChild(ol);
    grid.appendChild(farmCard);
    box.appendChild(grid);

    var nav = el('p', 'count');
    var prevRow = D.rows[r.rank - 2];
    var nextRow = D.rows[r.rank];
    if (prevRow) {
      var a = el('a', 'back', '← #' + prevRow.rank + ' ' + prevRow.name);
      a.href = '#/protocol/' + prevRow.slug;
      nav.appendChild(a);
      nav.appendChild(document.createTextNode('   '));
    }
    if (nextRow) {
      var b = el('a', 'back', '#' + nextRow.rank + ' ' + nextRow.name + ' →');
      b.href = '#/protocol/' + nextRow.slug;
      nav.appendChild(b);
    }
    box.appendChild(nav);
    view.appendChild(box);
  }

  function renderLive() {
    setNav('live');
    view.textContent = '';
    view.appendChild(el('p', 'count', 'These protocols already trade, so the board never ranks them. They are the comparables: their market-cap / TVL ratios set the multiples the pre-token board is priced off.'));
    var table = el('table');
    var thead = el('thead');
    var hr = el('tr');
    ['Protocol', 'Category', 'TVL', 'Market cap', 'Mcap / TVL'].forEach(function (h, i) {
      hr.appendChild(el('th', i >= 2 ? 'num' : null, h));
    });
    thead.appendChild(hr);
    table.appendChild(thead);
    var tbody = el('tbody');
    D.live.forEach(function (r) {
      var tr = el('tr');
      tr.style.cursor = 'default';
      var nameTd = el('td');
      nameTd.appendChild(document.createTextNode(r.name));
      nameTd.appendChild(el('span', 'slug', r.slug));
      tr.appendChild(nameTd);
      tr.appendChild(el('td', null, r.category || '—'));
      tr.appendChild(el('td', 'num', money(r.tvl_usd)));
      tr.appendChild(el('td', 'num', money(r.mcap_usd)));
      tr.appendChild(el('td', 'num', r.mcap_tvl_ratio === null ? 'n/a' : r.mcap_tvl_ratio.toFixed(3)));
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    view.appendChild(table);
  }

  function renderMethod() {
    setNav('method');
    view.textContent = '';
    var card = el('div', 'card');
    card.appendChild(el('h3', null, 'The model, in one line'));
    var f = el('p', 'formula');
    f.textContent = 'implied = TVL × category multiple × growth × maturity × breadth';
    card.appendChild(f);
    var p1 = el('p', null, 'Category multiple: the median market-cap / TVL of live-token protocols in the same category (at least 2 of them, else the global median of ' + D.global_multiple.toFixed(3) + '), clamped to 0.05–1.00. Growth: 1 + clamped 7-day change / 100 × 0.5. Maturity: 0.6 + min(age, 1095 days) / 1095 × 0.4. Breadth: 1 + 0.05 per extra chain, up to 1.20. Every input is a figure from the snapshot; no protocol name is ever special-cased.');
    card.appendChild(p1);
    var p2 = el('p', null, 'The watchlist is the floor, never the ceiling: the board covers all ' + D.watchlist_size + ' of its protocols and adds ' + D.early_size + ' more pre-token protocols below the floor or outside the house list, ranked by the same function. A protocol counts as pre-token only when its record carries no market cap, no CoinGecko id and no symbol, and it is not a wrapped, staked or bridged product of a token that already trades.');
    card.appendChild(p2);
    view.appendChild(card);

    var comps = el('div', 'card');
    comps.style.marginTop = '14px';
    comps.appendChild(el('h3', null, 'Comparables by category — the multiples, with their counts'));
    var table = el('table');
    var thead = el('thead');
    var hr = el('tr');
    ['Category', 'Live protocols', 'Median mcap / TVL'].forEach(function (h, i) {
      hr.appendChild(el('th', i > 0 ? 'num' : null, h));
    });
    thead.appendChild(hr);
    table.appendChild(thead);
    var tbody = el('tbody');
    D.comps.forEach(function (c) {
      var tr = el('tr');
      tr.style.cursor = 'default';
      tr.appendChild(el('td', null, c.category));
      tr.appendChild(el('td', 'num', String(c.n)));
      tr.appendChild(el('td', 'num', c.multiple.toFixed(3)));
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    comps.appendChild(table);
    view.appendChild(comps);

    var sandbox = el('div', 'card sandbox');
    sandbox.style.marginTop = '14px';
    sandbox.appendChild(el('h3', null, 'Model sandbox — try the levers (page only, the board keeps its published constants)'));
    var top = D.rows[0];
    var gwLabel = el('label', null, 'Growth weight: 0.50');
    var gw = document.createElement('input');
    gw.type = 'range'; gw.min = '0'; gw.max = '1'; gw.step = '0.05'; gw.value = '0.5';
    gwLabel.appendChild(gw);
    sandbox.appendChild(gwLabel);
    var bsLabel = el('label', null, 'Base scale: 1.00');
    var bs = document.createElement('input');
    bs.type = 'range'; bs.min = '0.5'; bs.max = '2'; bs.step = '0.05'; bs.value = '1';
    bsLabel.appendChild(bs);
    sandbox.appendChild(bsLabel);
    var out = el('p', 'mono', '');
    sandbox.appendChild(out);
    function recompute() {
      var g = Number(gw.value);
      var s = Number(bs.value);
      gwLabel.firstChild.textContent = 'Growth weight: ' + g.toFixed(2);
      bsLabel.firstChild.textContent = 'Base scale: ' + s.toFixed(2);
      var growth = 1 + Math.min(120, Math.max(-60, top.change_7d || 0)) / 100 * g;
      var implied = Math.max(1, Math.round(top.tvl_usd * top.category_multiple * growth * top.maturity_multiplier * top.breadth_multiplier * s));
      out.textContent = top.name + ': ' + money(top.tvl_usd) + ' × ' + top.category_multiple.toFixed(3) + ' × ' + growth.toFixed(3) +
        ' × ' + top.maturity_multiplier.toFixed(3) + ' × ' + top.breadth_multiplier.toFixed(2) + ' × ' + s.toFixed(2) +
        ' = ' + moneyFull(implied) + '  (published: ' + moneyFull(top.implied_value_usd) + ')';
    }
    gw.addEventListener('input', recompute);
    bs.addEventListener('input', recompute);
    recompute();
    view.appendChild(sandbox);
  }

  function route() {
    var parsed = parseHash();
    var r = parsed.route;
    if (r.indexOf('protocol/') === 0) {
      renderDetail(decodeURIComponent(r.slice('protocol/'.length)));
    } else if (r === 'live') {
      renderLive();
    } else if (r === 'method') {
      renderMethod();
    } else {
      var q = parsed.q;
      renderBoard({
        q: q.q || '',
        category: q.category || '',
        chain: q.chain || '',
        watchlist: q.watchlist === '1',
        minTvl: q.minTvl ? Number(q.minTvl) : 0,
        sort: q.sort || 'rank',
        page: q.page ? Number(q.page) : 1,
      });
    }
    var src = document.getElementById('source-line');
    if (src && !src.textContent) {
      src.textContent = 'Snapshot ' + D.as_of + ' · ' + D.source + ' · floor ' + money(D.floor_usd) + ' · model ' + D.model_version + ' · ' + D.board_size + ' rows.';
    }
    view.setAttribute('aria-busy', 'false');
  }

  if (!D || !D.rows) {
    view.textContent = 'No radar data loaded.';
    return;
  }
  window.addEventListener('hashchange', route);
  route();
})();
