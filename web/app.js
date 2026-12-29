(function () {
  'use strict';

  var data = window.DUEFOLD;
  var LIMIT = 25;
  var PAGE_SIZE = 25;
  var METHODS = [
    { key: 'rank', label: 'Original blend', note: 'Recent rate, boosted trees and logistic regression' },
    { key: 'lastRank', label: 'Latest late share', note: 'Highest reported late rate first' },
    { key: 'meanRank', label: 'Recent average', note: 'Average of up to four reports' },
    { key: 'trendRank', label: 'Recent trend', note: 'Latest rate plus half the recent change' },
    { key: 'logitRank', label: 'Logistic regression', note: 'Simpler statistical model' }
  ];

  var RULES_COPY = [
    'We used 2–4 consecutive reports available by the review date. To qualify, a company had to report fewer than 25% of payments late in its latest filing.',
    'We looked for the first period starting 1–200 days after the review date and allowed 450 days for filing. We counted a crossing when at least 25% of payments due were late. That threshold has no legal significance.',
    'If the next report was missing or invalid, we marked the outcome unknown.',
    'We fixed the rankings before checking outcomes. Each method gets the same number of checks. A fixed hash of the company number breaks ties.',
    'See the <a href="../README.md">study notes</a> for the methods and steps to reproduce the results.'
  ];

  var LIMITS_COPY = [
    'Companies report six months of payments at a time and can amend their figures. These totals cannot tell you when a particular invoice will be paid.',
    'UK reporting rules cover large businesses. Many smaller customers are missing.',
    '“Late” depends on the agreed deadline. A customer can pay on time under a long contract term and still strain your cash flow.',
    'We used one public export. Patterns in these reports may change.',
    'This exercise offers no credit rating, investment advice or estimate of financial distress.'
  ];

  function $(id) { return document.getElementById(id); }

  var cuts = data && Array.isArray(data.cuts)
    ? data.cuts.filter(function (c) { return c && Array.isArray(c.rows) && c.rows.length; })
    : [];

  if (!cuts.length) {
    $('nodata').hidden = false;
    return;
  }

  var state = {
    cut: cuts.length - 1,
    share: 0.1,
    query: '',
    scope: 'rank',
    page: 0,
    id: null,
    tab: 'call',
    revealed: {},
    notes: {},
    cashSales: 15000,
    cashDays: 14
  };
  var sortedCache = {};

  /* ---------- formatting & data helpers ---------- */

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function num(n) { return typeof n === 'number' && isFinite(n) ? n.toLocaleString('en-GB') : '–'; }
  function fig(n, d) {
    return typeof n === 'number' && isFinite(n)
      ? n.toLocaleString('en-GB', { maximumFractionDigits: typeof d === 'number' ? d : 1 })
      : '–';
  }
  function pct(n) { return typeof n === 'number' && isFinite(n) ? fig(n, 1) + '%' : '–'; }
  function money(n) { return typeof n === 'number' && isFinite(n) ? '£' + Math.round(n).toLocaleString('en-GB') : '–'; }
  function fmtDate(iso, short) {
    var d = new Date(String(iso) + 'T00:00:00Z');
    if (isNaN(d.getTime())) return String(iso || 'date not given');
    return d.toLocaleDateString('en-GB', short
      ? { month: 'short', year: '2-digit', timeZone: 'UTC' }
      : { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  }
  function fmtCutShort(iso) {
    var d = new Date(String(iso) + 'T00:00:00Z');
    return isNaN(d.getTime()) ? String(iso || '') : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit', timeZone: 'UTC' });
  }
  function reportUrl(id) { return 'https://check-payment-practices.service.gov.uk/report/' + encodeURIComponent(id); }
  function reportLink(id, label) { return '<a href="' + esc(reportUrl(id)) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + '</a>'; }
  function companiesText(n) { return num(n) + (n === 1 ? ' company' : ' companies'); }

  function cut() { return cuts[state.cut]; }
  function rows() {
    var c = cut();
    if (!sortedCache[c.date]) sortedCache[c.date] = c.rows.slice().sort(function (a, b) { return a.rank - b.rank; });
    return sortedCache[c.date];
  }
  function reviewCountFor(list, share) { return Math.ceil(list.length * share - 1e-9); }
  function reviewCount() { return reviewCountFor(rows(), state.share); }
  function isRevealed() { return !!state.revealed[cut().date]; }
  function historyOf(row) { return row && Array.isArray(row.history) ? row.history : []; }
  function latestOf(row) { var h = historyOf(row); return h.length ? h[h.length - 1] : null; }
  function methodByKey(key) {
    for (var i = 0; i < METHODS.length; i++) if (METHODS[i].key === key) return METHODS[i];
    return METHODS[0];
  }
  function orderKey() { return state.scope === 'dropped' ? 'lastRank' : (state.scope === 'new' || state.scope === 'all') ? 'rank' : state.scope; }

  function listRows() {
    var all = rows(), q = state.query.trim().toLowerCase();
    if (q) {
      return all.filter(function (r) {
        return String(r.name).toLowerCase().indexOf(q) !== -1 || String(r.id).toLowerCase().indexOf(q) !== -1;
      });
    }
    var k = reviewCount(), key = orderKey();
    if (state.scope === 'all') return all;
    return all.filter(function (r) {
      if (r[key] > k) return false;
      if (state.scope === 'new') return r.lastRank > k;
      if (state.scope === 'dropped') return r.rank > k;
      return true;
    }).sort(function (a, b) { return a[key] - b[key]; });
  }

  function keepOrResetSelection() {
    var found = listRows();
    var idx = -1;
    for (var i = 0; i < found.length; i++) {
      if (found[i].id === state.id) { idx = i; break; }
    }
    if (idx !== -1) {
      state.page = Math.floor(idx / PAGE_SIZE);
    } else {
      state.page = 0;
      var first = found[0] || rows()[0];
      if (first) state.id = first.id;
    }
  }

  function diffCounts() {
    var k = reviewCount(), all = rows(), duefoldOnly = 0, latestOnly = 0;
    for (var i = 0; i < all.length; i++) {
      var r = all[i];
      if (r.rank <= k && r.lastRank > k) duefoldOnly++;
      else if (r.lastRank <= k && r.rank > k) latestOnly++;
    }
    return { duefoldOnly: duefoldOnly, latestOnly: latestOnly, shared: k - duefoldOnly };
  }

  function selectedRow() {
    var all = rows();
    for (var i = 0; i < all.length; i++) if (all[i].id === state.id) return all[i];
    var vis = listRows();
    return vis.length ? vis[0] : all[0];
  }

  /* ---------- plain-language copy generators ---------- */

  function shortDelta(row) {
    var h = historyOf(row), last = latestOf(row);
    if (!last) return 'No earlier filing';
    if (h.length < 2) return pct(last.late) + ' late in latest filing';
    var prev = h[h.length - 2], diff = last.late - prev.late;
    if (Math.abs(diff) < 1) return 'Unchanged at ' + pct(prev.late);
    return (diff > 0 ? 'Up from ' : 'Down from ') + pct(prev.late);
  }

  function findingText(row) {
    var h = historyOf(row), last = latestOf(row);
    if (!last) return 'No earlier filing was available on this date.';
    var text = 'For the period ending ' + fmtDate(last.end) + ', ' + pct(last.late) +
      ' of payments due missed the agreed deadline';
    if (h.length > 1) {
      var prev = h[h.length - 2];
      text += (last.late === prev.late ? ', unchanged from the previous period' :
        ', ' + (last.late > prev.late ? 'up' : 'down') + ' from ' + pct(prev.late) + ' in the previous period');
    }
    text += '. The company took ' + fig(last.days) + ' days on average to pay.';
    if (typeof last.slow === 'number') text += ' ' + pct(last.slow) + ' took over 60 days.';
    return text;
  }

  function renewalQuestions(row) {
    var h = historyOf(row), last = latestOf(row), list = [];
    if (!last) return ['What payment term applies to our renewal, and when does the clock start?'];
    if (h.length > 1) {
      var prev = h[h.length - 2];
      if (last.late - prev.late >= 3) {
        list.push('The share of payments you reported late rose from ' + pct(prev.late) + ' to ' + pct(last.late) +
          '. Have you changed how you approve invoices or schedule payments?');
      }
      if (last.days - prev.days >= 3) {
        list.push('Average time to pay rose from ' + fig(prev.days) + ' to ' + fig(last.days) +
          ' days. Which payment term will apply to our renewal?');
      }
      var lates = h.map(function (x) { return x.late; });
      if (Math.max.apply(null, lates) - Math.min.apply(null, lates) >= 15) {
        list.push('Your late payment rate has varied widely. Do delays cluster at certain times of year or affect certain types of invoices?');
      }
    }
    if (last.slow >= 5) list.push(pct(last.slow) + ' of paid invoices took over 60 days. Would ours fall into that group, and why?');
    if (last.late >= 15) list.push('What typically delays an invoice past its agreed due date, and who can resolve a hold quickly?');
    list.push('Can you confirm in writing when the payment period starts, how long it lasts and what details you need on our invoices?');
    list.push('Do these company-wide filings reflect how smaller suppliers like us are paid?');
    return list.slice(0, 4);
  }

  function defaultNote(row) {
    var lines = [
      'DUEFOLD RENEWAL CHECK (historical exercise)',
      row.name + ' (Company no. ' + row.id + ')',
      'Decision cut-off: ' + fmtDate(cut().date),
      'Ranks (of ' + rows().length + '): Blend #' + row.rank + ' | Latest share #' + row.lastRank + ' | Logistic #' + row.logitRank,
      '',
      'Statutory filings (late = % by count missing agreed terms)'
    ];
    historyOf(row).forEach(function (x) {
      lines.push('- Period to ' + fmtDate(x.end) + ': ' + pct(x.late) + ' late, ' + fig(x.days) + ' avg days, ' + pct(x.slow) + ' over 60d. ' + reportUrl(x.report));
    });
    lines.push('', 'Questions before renewal');
    renewalQuestions(row).forEach(function (q) { lines.push('- ' + q); });
    lines.push('', 'Customer response:', 'What our ledger shows:', 'Next step and owner:', '',
      'This note uses company-wide reports. It offers no credit rating, investment advice or forecast for an individual invoice.',
      'Contains public sector information licensed under the Open Government Licence v3.0.');
    return lines.join('\n');
  }

  /* ---------- top bar & standing ---------- */

  function renderCutControls() {
    var html = '';
    for (var i = cuts.length - 1; i >= 0; i--) {
      html += '<label class="seg-option"><input type="radio" name="cut" value="' + i + '"' +
        (i === state.cut ? ' checked' : '') + '><span>' + esc(fmtCutShort(cuts[i].date)) + '</span></label>';
    }
    $('cut-group').innerHTML = html;
  }

  function renderStanding() {
    var k = reviewCount(), total = rows().length, open = isRevealed();
    $('standing-capacity').textContent = num(k) + ' checks of ' + num(total) + ' (' + Math.round(state.share * 100) + '% budget · ' + fmtDate(cut().date) + ')';
    var pill = $('standing-state');
    pill.textContent = open ? 'Outcomes open · ' + fmtCutShort(cut().date) : 'Outcomes hidden';
    pill.className = 'standing-state' + (open ? ' is-open' : '');
    $('toggle-reveal').setAttribute('aria-pressed', open ? 'true' : 'false');
    $('toggle-reveal-label').textContent = open ? 'Hide outcomes' : 'Reveal outcomes';

    var diffs = diffCounts();
    var btns = document.querySelectorAll('[data-quick-scope]');
    for (var i = 0; i < btns.length; i++) {
      var sc = btns[i].getAttribute('data-quick-scope');
      btns[i].textContent = (sc === 'new' ? 'Blend only · ' : 'Latest only · ') + num(sc === 'new' ? diffs.duefoldOnly : diffs.latestOnly);
      btns[i].setAttribute('aria-pressed', state.scope === sc && !state.query.trim() ? 'true' : 'false');
    }
  }

  /* ---------- left pane: tabular review ledger ---------- */

  function renderList() {
    var found = listRows(), k = reviewCount(), allCount = rows().length, current = selectedRow().id;
    var pages = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
    state.page = Math.max(0, Math.min(state.page, pages - 1));
    var start = state.page * PAGE_SIZE, shown = found.slice(start, start + PAGE_SIZE);
    var q = state.query.trim(), rankField = q ? 'rank' : orderKey();

    $('search-clear').hidden = !q;
    $('ledger-count').textContent = q ? companiesText(found.length) + ' matching' : companiesText(found.length);
    $('ledger-diff-note').textContent = q
      ? 'Across all ' + num(allCount) + ' eligible'
      : state.scope === 'new' ? 'Blend only vs Latest'
      : state.scope === 'dropped' ? 'Latest only vs blend'
      : state.scope === 'all' ? 'All eligible (blend order)'
      : methodByKey(orderKey()).label;

    if (!shown.length) {
      $('queue-list').innerHTML =
        '<li class="ledger-empty"><strong>No eligible company matches</strong>' +
        'Clear the search or switch cut-off date. Companies without two consecutive filings or already at 25% late or above are excluded (see Evidence &amp; limits).</li>';
    } else {
      var open = isRevealed(), html = '';
      for (var i = 0; i < shown.length; i++) {
        var r = shown[i], last = latestOf(r), flags = '';
        if (r.rank <= k && r.lastRank > k) flags += '<span class="row-flag is-diff">Blend only (Latest #' + num(r.lastRank) + ')</span>';
        else if (r.lastRank <= k && r.rank > k) flags += '<span class="row-flag is-latest">Latest only (Blend #' + num(r.rank) + ')</span>';
        if (open) {
          if (r.outcome) {
            var c = r.outcome.late >= LIMIT;
            flags += '<span class="row-flag ' + (c ? 'is-crossed' : 'is-below') + '">Later ' + pct(r.outcome.late) + (c ? ' · ≥25%' : ' · <25%') + '</span>';
          } else {
            flags += '<span class="row-flag is-untracked">No follow-up</span>';
          }
        }
        html += '<li><button type="button" class="ledger-row" data-id="' + esc(r.id) + '"' + (r.id === current ? ' aria-current="true"' : '') + '>' +
          '<span class="row-rank">' + num(r[rankField]) + '</span>' +
          '<span class="row-main"><span class="row-name">' + esc(r.name) + '</span><span class="row-sub">' + esc(shortDelta(r)) + '</span>' +
          (flags ? '<span class="row-flags">' + flags + '</span>' : '') + '</span>' +
          '<span class="row-late">' + pct(last && last.late) + '</span>' +
          '<span class="row-days">' + (last ? fig(last.days, 0) + 'd' : '–') + '</span></button></li>';
        if (!q && state.scope === 'all' && r.rank === k && (start + i + 1) < found.length) {
          html += '<li class="cutoff-divider" role="separator">Review cutoff · Top ' + num(k) + ' of ' + num(allCount) + ' above this line</li>';
        }
      }
      $('queue-list').innerHTML = html;
    }

    $('page-indicator').textContent = 'Page ' + num(state.page + 1) + ' of ' + num(pages);
    $('page-prev').disabled = state.page <= 0;
    $('page-next').disabled = state.page >= pages - 1;
  }

  /* ---------- data picture 1: payment history & fold chart ---------- */

  function drawHistoryChart() {
    var host = $('history-chart');
    if (!host) return;
    var row = selectedRow(), h = historyOf(row), open = isRevealed(), out = open ? row.outcome : null;
    var W = Math.max(280, Math.round(host.clientWidth || 640)), H = 226;
    var padL = 38, padR = 14, padT = 30, padB = 42, plotW = W - padL - padR, plotH = H - padT - padB;
    var foldX = Math.round(padL + plotW * 0.72);

    var vals = h.map(function (p) { return p.late; });
    if (out) vals.push(out.late);
    var yMax = Math.min(100, Math.max(40, Math.ceil((Math.max.apply(null, vals.concat([LIMIT])) + 8) / 10) * 10));
    function yPos(v) { return padT + plotH * (1 - v / yMax); }
    var preW = foldX - padL;
    function xPos(idx) {
      if (h.length <= 1) return padL + preW * 0.5;
      var inset = Math.min(34, preW * 0.14);
      return padL + inset + (preW - inset * 2) * (idx / (h.length - 1));
    }

    var outX = foldX + (W - padR - foldX) * 0.5, yLimit = yPos(LIMIT), step = yMax > 60 ? 20 : 10;
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" aria-hidden="true" focusable="false">';
    s += '<defs><pattern id="fold-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">' +
      '<line x1="0" y1="0" x2="0" y2="8" stroke="rgba(131,76,15,0.16)" stroke-width="1.5"/></pattern></defs>';
    s += '<rect class="' + (open ? 'svg-chamber-open' : 'svg-chamber-sealed') + '" x="' + foldX + '" y="' + padT + '" width="' + (W - padR - foldX) + '" height="' + plotH + '" rx="2"/>';
    if (!open) s += '<rect fill="url(#fold-hatch)" x="' + foldX + '" y="' + padT + '" width="' + (W - padR - foldX) + '" height="' + plotH + '" rx="2"/>';

    for (var v = 0; v <= yMax; v += step) {
      var yv = yPos(v);
      s += '<line class="svg-grid" x1="' + padL + '" x2="' + (W - padR) + '" y1="' + yv.toFixed(1) + '" y2="' + yv.toFixed(1) + '"/>';
      if (Math.abs(yv - yLimit) >= 14) s += '<text class="svg-axis" x="' + (padL - 7) + '" y="' + (yv + 4).toFixed(1) + '" text-anchor="end">' + v + '%</text>';
    }
    s += '<line class="svg-limit" x1="' + padL + '" x2="' + (W - padR) + '" y1="' + yLimit.toFixed(1) + '" y2="' + yLimit.toFixed(1) + '"/>';
    s += '<text class="svg-limit-txt" x="' + (padL - 7) + '" y="' + (yLimit + 4).toFixed(1) + '" text-anchor="end">25%</text>';
    s += '<line class="svg-fold-line" x1="' + foldX + '" x2="' + foldX + '" y1="10" y2="' + (padT + plotH + 8) + '"/>';
    s += '<text class="svg-stamp" x="' + (foldX - 8) + '" y="18" text-anchor="end">Filed by ' + esc(fmtCutShort(cut().date)) + '</text>';
    s += '<text class="svg-stamp" x="' + (foldX + 8) + '" y="18" text-anchor="start">Later</text>';

    if (h.length > 1) {
      s += '<polyline class="svg-line" points="' + h.map(function (p, i) { return xPos(i).toFixed(1) + ',' + yPos(p.late).toFixed(1); }).join(' ') + '"/>';
    }
    for (var i = 0; i < h.length; i++) {
      var p = h[i], px = xPos(i), py = yPos(p.late), ly = py < padT + 18 ? py + 18 : py - 10;
      s += '<circle class="svg-dot" cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="4.2"/>';
      s += '<text class="svg-val" x="' + px.toFixed(1) + '" y="' + ly.toFixed(1) + '" text-anchor="middle">' + esc(pct(p.late)) + '</text>';
      s += '<text class="svg-axis" x="' + px.toFixed(1) + '" y="' + (padT + plotH + 18) + '" text-anchor="middle">' + esc(fmtDate(p.end, true)) + '</text>';
    }

    if (!open) {
      s += '<text class="svg-sealed-txt" x="' + outX.toFixed(1) + '" y="' + (padT + plotH * 0.26).toFixed(1) + '" text-anchor="middle">Hidden</text>';
    } else if (out) {
      var cls = out.late >= LIMIT ? 'is-crossed' : 'is-below', oy = yPos(out.late), oly = oy < padT + 18 ? oy + 18 : oy - 11;
      if (h.length > 0) {
        var li = h.length - 1;
        s += '<line class="svg-bridge ' + cls + '" x1="' + xPos(li).toFixed(1) + '" y1="' + yPos(h[li].late).toFixed(1) + '" x2="' + outX.toFixed(1) + '" y2="' + oy.toFixed(1) + '"/>';
      }
      s += '<circle class="svg-out-dot ' + cls + '" cx="' + outX.toFixed(1) + '" cy="' + oy.toFixed(1) + '" r="5"/>';
      s += '<text class="svg-val ' + cls + '" x="' + outX.toFixed(1) + '" y="' + oly.toFixed(1) + '" text-anchor="middle">' + esc(pct(out.late)) + '</text>';
      s += '<text class="svg-axis" x="' + outX.toFixed(1) + '" y="' + (padT + plotH + 18) + '" text-anchor="middle">' + esc(fmtDate(out.end, true)) + '</text>';
    } else {
      s += '<text class="svg-sealed-txt" x="' + outX.toFixed(1) + '" y="' + (padT + plotH * 0.26).toFixed(1) + '" text-anchor="middle">Unknown</text>';
    }
    s += '<text class="svg-axis" x="' + padL + '" y="' + (H - 4) + '">Period ends · dashed line at 25%</text></svg>';
    host.innerHTML = s;
  }

  /* ---------- right pane: company dossier ---------- */

  function outcomeStripHtml(row) {
    if (!isRevealed()) {
      return '<div class="outcome-strip is-folded"><div class="outcome-copy">' +
        '<p class="outcome-headline">Would you check this customer first?</p>' +
        '<p class="outcome-detail">Choose who to contact before seeing the next filing.</p></div>' +
        '<button type="button" class="btn-primary" id="reveal-inline">Reveal outcomes</button></div>';
    }
    var o = row.outcome;
    if (o) {
      var crossed = o.late >= LIMIT;
      return '<div class="outcome-strip ' + (crossed ? 'is-crossed' : 'is-below') + '"><div class="outcome-copy">' +
        '<p class="outcome-headline">Later period: ' + esc(pct(o.late)) + ' paid late — ' + (crossed ? 'at or above 25% threshold' : 'remained below 25%') + '</p>' +
        '<p class="outcome-detail">Period ' + esc(fmtDate(o.start)) + ' to ' + esc(fmtDate(o.end)) + ', filed ' + esc(fmtDate(o.filed)) + ' · ' + reportLink(o.report, 'Open official UK filing') + '</p></div>' +
        '<button type="button" class="btn-subtle" id="reveal-inline">Hide outcome</button></div>';
    }
    return '<div class="outcome-strip is-untracked"><div class="outcome-copy">' +
      '<p class="outcome-headline">Outcome unknown</p>' +
      '<p class="outcome-detail">We found no usable first report within 450 days. We cannot tell whether payments improved.</p></div>' +
      '<button type="button" class="btn-subtle" id="reveal-inline">Hide outcome</button></div>';
  }

  function comparisonVerdictHtml(row, k) {
    var earlier = historyOf(row).slice(0, -1);
    var breaches = earlier.filter(function (p) { return p.late >= LIMIT; }).length;
    var lead = row.rank <= k && row.lastRank > k ? 'The blend selects this company. The latest-rate rule leaves it out.'
      : row.rank > k && row.lastRank <= k ? 'The latest-rate rule selects this company. The blend leaves it out.'
      : row.rank <= k ? 'Both the blend and the latest-rate rule select this company.'
      : 'Neither the blend nor the latest-rate rule selects this company.';
    return '<p class="comparison-verdict"><strong>' + esc(lead) + '</strong> Blend #' + num(row.rank) + ' vs Latest share #' + num(row.lastRank) +
      '. ' + num(breaches) + ' of ' + num(earlier.length) + ' earlier reports shown here reached 25%. These figures alone cannot explain the ranking.</p>';
  }

  function rankTableHtml(row, k, total) {
    var railCap = Math.min(total, Math.max(k * 2, 10)), cutPct = Math.min(100, (k / railCap) * 100);
    var trs = METHODS.map(function (m, idx) {
      var rnk = row[m.key], inside = rnk <= k, fillPct = Math.min(100, Math.max(2, (rnk / railCap) * 100));
      return '<tr' + (idx === 0 ? ' class="is-ours"' : '') + '><th scope="row">' + esc(m.label) + '<span class="cell-note">' + esc(m.note) + '</span></th>' +
        '<td class="num-col"><strong>#' + num(rnk) + '</strong></td>' +
        '<td class="rank-rail-cell" aria-hidden="true"><div class="rank-rail"><div class="rank-rail-fill' + (inside ? ' is-in' : '') + '" style="width:' + fillPct.toFixed(1) + '%"></div><div class="rank-rail-cut" style="left:' + cutPct.toFixed(1) + '%"></div></div></td>' +
        '<td class="num-col"><span class="status-txt ' + (inside ? 'is-in' : 'is-out') + '">' + (inside ? 'In top ' + num(k) : 'Outside') + '</span></td></tr>';
    }).join('');
    return '<div class="table-wrap"><table class="rank-table"><thead><tr><th scope="col">Ranking method</th><th scope="col" class="num-col">Rank</th>' +
      '<th scope="col" class="rank-rail-cell">vs Cutoff (' + num(k) + ')</th><th scope="col" class="num-col">Status</th></tr></thead><tbody>' + trs + '</tbody></table></div>';
  }

  function updateCashOutput() {
    var out = $('cash-output'), form = $('cash-formula');
    if (!out || !form) return;
    var salesField = $('cash-sales'), daysField = $('cash-days');
    if (!salesField.value || !daysField.value || !Number.isFinite(Number(salesField.value)) ||
        Number(salesField.value) < 0 || !Number.isInteger(Number(daysField.value)) ||
        Number(daysField.value) < 0 || Number(daysField.value) > 365) {
      out.textContent = 'Check the figures';
      form.textContent = 'Use non-negative sales and a whole number of days from 0 to 365.';
      return;
    }
    var sales = Number(state.cashSales);
    var days = Math.max(0, Math.min(365, Number(state.cashDays) || 0));
    out.textContent = money(sales / 30 * days) + ' extra cash tied up';
    form.textContent = money(sales) + ' ÷ 30 × ' + fig(days, 0) + ' extra days (temporary working capital, assuming payment in full)';
    var sBtns = document.querySelectorAll('[data-preset-sales]');
    for (var i = 0; i < sBtns.length; i++) sBtns[i].setAttribute('aria-pressed', Number(sBtns[i].getAttribute('data-preset-sales')) === sales ? 'true' : 'false');
    var dBtns = document.querySelectorAll('[data-preset-days]');
    for (var j = 0; j < dBtns.length; j++) dBtns[j].setAttribute('aria-pressed', Number(dBtns[j].getAttribute('data-preset-days')) === days ? 'true' : 'false');
  }

  function renderDossier() {
    if (!listRows().length) {
      $('dossier').innerHTML = '<div class="dossier-section"><h1 class="dossier-title">No matching company</h1>' +
        '<p class="dossier-finding">Clear the search box or switch cut-off dates. Companies with fewer than two consecutive filings or already reporting 25% late or above are outside this early-warning shortlist.</p></div>';
      return;
    }
    var row = selectedRow();
    state.id = row.id;
    var k = reviewCount(), total = rows().length, h = historyOf(row), last = latestOf(row), qs = renewalQuestions(row);
    var noteKey = cut().date + '|' + row.id;
    var isEdited = Object.prototype.hasOwnProperty.call(state.notes, noteKey);
    var noteText = isEdited ? state.notes[noteKey] : defaultNote(row);

    var chartDesc = 'Percentage of payments due that missed the deadline for ' + row.name + ': ' +
      h.map(function (p) { return fmtDate(p.end) + ', ' + pct(p.late); }).join('; ') + '.' +
      (isRevealed() ? (row.outcome ? ' Follow-up period: ' + pct(row.outcome.late) + '.' : ' Follow-up result not tracked.') : ' Follow-up period hidden.');

    var filingRows = h.slice().reverse().map(function (p) {
      return '<tr><th scope="row">' + esc(fmtDate(p.end)) + '</th><td>' + esc(pct(p.late)) + '</td><td>' + esc(fig(p.days)) +
        '</td><td>' + esc(pct(p.slow)) + '</td><td>' + reportLink(p.report, 'Report #' + p.report) +
        '<span class="cell-note">filed ' + esc(fmtDate(p.filed)) + '</span></td></tr>';
    }).join('');
    var inDuefold = row.rank <= k;

    $('dossier').innerHTML =
      '<div class="dossier-section">' +
        '<button type="button" class="btn-subtle back-to-list" id="back-to-list">' +
          '<svg class="ico" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">' +
            '<path d="M10 3.5L5.5 8L10 12.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>Back to ledger</button>' +
        '<p class="dossier-meta"><span class="meta-status' + (inDuefold ? '' : ' is-outside') + '">' +
          (inDuefold ? 'In blend top ' + Math.round(state.share * 100) + '%' : 'Outside blend shortlist') + ' · #' + num(row.rank) + ' of ' + num(total) +
          '</span><span class="mono">Co. ' + esc(row.id) + '</span><span>Filed by ' + esc(fmtDate(cut().date)) + '</span></p>' +
        '<h1 class="dossier-title" id="company-heading" tabindex="-1">' + esc(row.name) + '</h1>' +
        '<p class="dossier-finding">' + esc(findingText(row)) + '</p>' +
      '</div>' +

      '<section class="dossier-section" aria-label="Payment history">' +
        '<div class="section-head"><h2>Payment history</h2><p class="section-hint">Percentage of payments due that missed the deadline, by count</p></div>' +
        '<figure data-picture class="fold-figure" role="img" aria-label="' + esc(chartDesc) + '"><div class="chart-host" id="history-chart"></div></figure>' +
        outcomeStripHtml(row) +
        '<details class="filings-disclosure"><summary>View original UK filings (' + num(h.length) + ' reports)</summary>' +
          '<div class="table-wrap"><table class="data-table"><caption>Figures filed by ' + esc(fmtDate(cut().date)) + ', newest first</caption>' +
          '<thead><tr><th scope="col">Period ending</th><th scope="col">Paid late</th><th scope="col">Avg days</th><th scope="col">Over 60 days</th><th scope="col">UK filing</th></tr></thead>' +
          '<tbody>' + filingRows + '</tbody></table></div></details>' +
      '</section>' +

      '<section class="dossier-section" aria-label="Ranking comparison">' +
        '<div class="section-head"><h2>How the five rankings place this company</h2><p class="section-hint">Rank 1 comes first · same ' + num(k) + '-company budget</p></div>' +
        comparisonVerdictHtml(row, k) + rankTableHtml(row, k, total) +
        '<p class="section-hint">Blend score: <span class="tabular">' + (typeof row.score === 'number' ? row.score.toFixed(3) : '–') + '</span> on a scale of 0 to 1. Higher scores come first. The score gives no probability or credit rating.</p>' +
      '</section>' +

      '<section class="dossier-section" aria-label="Renewal preparation"><div class="action-grid">' +
        '<div><div class="section-head"><h2>Ask before you renew</h2></div><p class="ask-lead">' + esc(qs[0]) + '</p>' +
          (qs.length > 1 ? '<ul class="ask-list">' + qs.slice(1).map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') + '</ul>' : '') +
          '<p class="section-hint hint-spaced">Simple rules pick these questions from the filings. They do not explain the model’s ranking.</p></div>' +
        '<div class="cash-box"><div class="section-head"><h2>How much cash would a delay tie up?</h2></div>' +
          '<p class="cash-ground">Latest filing: ' + esc(fig(last && last.days)) + ' avg days · ' + esc(pct(last && last.slow)) + ' over 60 days</p>' +
          '<p class="section-hint">Try a fictional example with steady sales and the same delay on every payment. The calculation uses only the figures you enter.</p>' +
          '<div class="cash-controls">' +
            '<div class="cash-field"><div class="cash-field-top"><label for="cash-sales">Sales every 30 days</label><div class="preset-row">' +
              '<button type="button" class="preset-btn" data-preset-sales="3000">£3k</button>' +
              '<button type="button" class="preset-btn" data-preset-sales="15000">£15k</button>' +
              '<button type="button" class="preset-btn" data-preset-sales="60000">£60k</button></div></div>' +
              '<div class="num-input-wrap"><span class="num-prefix" aria-hidden="true">£</span><input type="number" id="cash-sales" min="0" step="any" value="' + esc(state.cashSales) + '"></div></div>' +
            '<div class="cash-field"><div class="cash-field-top"><label for="cash-days">Extra days to pay</label><div class="preset-row">' +
              '<button type="button" class="preset-btn" data-preset-days="7">7d</button>' +
              '<button type="button" class="preset-btn" data-preset-days="14">14d</button>' +
              '<button type="button" class="preset-btn" data-preset-days="30">30d</button></div></div>' +
              '<div class="num-input-wrap"><input type="number" id="cash-days" min="0" max="365" step="1" value="' + esc(state.cashDays) + '"><span class="num-suffix" aria-hidden="true">days</span></div></div>' +
          '</div>' +
          '<div class="cash-result"><output id="cash-output" for="cash-sales cash-days" aria-live="polite"></output><p class="cash-formula" id="cash-formula"></p></div>' +
        '</div>' +
      '</div></section>' +

      '<section class="dossier-section" aria-label="Renewal review note">' +
        '<div class="section-head"><h2><label for="review-note">Renewal review note</label></h2><p class="section-hint">Use fictional details only. Reloading clears your notes. The note leaves out later outcomes.</p></div>' +
        '<textarea id="review-note" class="note-textarea" spellcheck="false">' + esc(noteText) + '</textarea>' +
        '<div class="note-actions"><button type="button" class="btn-primary" id="copy-note">Copy note</button>' +
          '<button type="button" class="btn-subtle" id="export-note">Export .txt</button>' +
          '<button type="button" class="btn-subtle" id="reset-note"' + (isEdited ? '' : ' disabled') + '>Reset draft</button>' +
          '<span class="note-status" id="note-status" role="status"></span></div>' +
      '</section>';

    updateCashOutput();
    drawHistoryChart();
  }

  /* ---------- evidence & data picture 2 ---------- */

  function tallyCut(rowList, k, key) {
    var picked = 0, hits = 0, untracked = 0;
    for (var i = 0; i < rowList.length; i++) {
      var r = rowList[i];
      if (r[key] > k) continue;
      picked++;
      if (!r.outcome) untracked++;
      else if (r.outcome.late >= LIMIT) hits++;
    }
    return { picked: picked, hits: hits, untracked: untracked };
  }

  function drawEvidenceBars(results, randomExpected) {
    var host = $('evidence-bars');
    if (!host) return;
    var W = Math.max(280, Math.round(host.clientWidth || 560)), narrow = W < 430;
    var scaleMax = Math.ceil(Math.max.apply(null, results.map(function (r) { return r.hits; }).concat([randomExpected, 1])) * 1.15);
    var padL = narrow ? 4 : 148, padR = 46, topPad = narrow ? 24 : 28, rowH = narrow ? 44 : 34;
    var H = topPad + results.length * rowH + 12, barW = W - padL - padR;
    var rx = padL + (randomExpected / scaleMax) * barW;

    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" aria-hidden="true" focusable="false">';
    if (!narrow) s += '<line x1="' + padL + '" x2="' + padL + '" y1="' + (topPad - 4) + '" y2="' + (H - 8) + '" stroke="rgba(22,25,29,0.2)" stroke-width="1"/>';
    if (!narrow) s += '<line x1="' + rx.toFixed(1) + '" x2="' + rx.toFixed(1) + '" y1="' + (narrow ? 16 : 18) + '" y2="' + (H - 8) + '" stroke="#5A6370" stroke-width="1.25" stroke-dasharray="3 3"/>';
    s += '<text x="' + (narrow ? Math.min(W - 6, rx + 4) : rx).toFixed(1) + '" y="' + (narrow ? 12 : 13) + '"' +
      (narrow ? '' : ' text-anchor="middle"') + ' font-size="11" font-weight="600" fill="#5A6370">Random: ' + esc(fig(randomExpected, 1)) + '</text>';

    results.forEach(function (item, idx) {
      var y = topPad + idx * rowH, bw = Math.max(2, (item.hits / scaleMax) * barW), ours = idx === 0;
      var fill = ours ? '#1B437A' : '#858E9A', txt = ours ? '#1B437A' : '#16191D';
      var barY = narrow ? y + 19 : y + 5, barH = narrow ? 14 : 16, valY = narrow ? y + 30 : y + 17;
      s += '<text x="' + (narrow ? padL : padL - 10) + '" y="' + (narrow ? y + 13 : y + 17) + '"' +
        (narrow ? '' : ' text-anchor="end"') + ' font-size="12" font-weight="' + (ours ? '700' : '500') + '" fill="' + txt + '">' + esc(item.method.label) + '</text>';
      s += '<rect x="' + padL + '" y="' + barY + '" width="' + barW + '" height="' + barH + '" rx="3" fill="#ECEAE2"/>';
      s += '<rect x="' + padL + '" y="' + barY + '" width="' + bw.toFixed(1) + '" height="' + barH + '" rx="3" fill="' + fill + '"/>';
      s += '<text x="' + (padL + bw + 7).toFixed(1) + '" y="' + valY + '" font-size="12" font-weight="700" fill="' + txt + '">' + esc(num(item.hits)) + '</text>';
    });
    s += '</svg>';
    host.innerHTML = s;
  }

  function pooledBlockHtml() {
    var total = { slots: 0, events: 0, unknown: 0, shared: 0, random: 0, fresh: 0, decisions: 0 };
    var methodRows = METHODS.map(function (m) {
      var reviews = 0, hits = 0, unknown = 0, fresh = 0, freshChecks = 0;
      cuts.forEach(function (c) {
        var k = reviewCountFor(c.rows, state.share);
        c.rows.forEach(function (r) {
          var crossing = !!(r.outcome && r.outcome.late >= LIMIT);
          var noEarlier = historyOf(r).every(function (p) { return p.late < LIMIT; });
          if (m.key === 'rank') {
            total.decisions++;
            if (crossing) { total.events++; total.random += k / c.rows.length; if (noEarlier) total.fresh++; }
            if (!r.outcome) total.unknown++;
            if (r.rank <= k && r.lastRank <= k) total.shared++;
          }
          if (r[m.key] > k) return;
          reviews++;
          if (!r.outcome) unknown++;
          if (crossing) hits++;
          if (noEarlier) { freshChecks++; if (crossing) fresh++; }
        });
      });
      return { method: m, reviews: reviews, hits: hits, unknown: unknown, fresh: fresh, freshChecks: freshChecks };
    });
    total.slots = methodRows[0].reviews;

    var comp = data.comparison || {};
    var ci = Array.isArray(comp.fixed_queue_cluster_interval_pp) ? comp.fixed_queue_cluster_interval_pp : null;
    var ext = Array.isArray(comp.unknown_extremes_delta_hits) ? comp.unknown_extremes_delta_hits : null;

    var trs = methodRows.map(function (x, i) {
      return '<tr' + (i === 0 ? ' class="is-ours"' : '') + '><th scope="row">' + esc(x.method.label) + '</th><td>' + num(x.hits) +
        '</td><td>' + esc(pct(total.events ? (100 * x.hits / total.events) : 0)) + '</td><td>' + num(x.unknown) + '</td><td>' + num(x.fresh) + ' / ' + num(x.freshChecks) + '</td></tr>';
    }).join('');

    var honesty = state.share === 0.1 && ci
      ? '<div class="honesty-callout"><strong>The blend showed no clear advantage over the latest rate.</strong> At the 10% budget, the difference in recall was ' +
        (comp.recall_gain_pp >= 0 ? '+' : '') + comp.recall_gain_pp.toFixed(2) + ' percentage points (95% firm-clustered bootstrap interval: ' +
        ci[0].toFixed(2) + ' to ' + (ci[1] >= 0 ? '+' : '') + ci[1].toFixed(2) + ' pp' +
        (ext ? ', range allowing for missing outcomes ' + ext[0] + ' to +' + ext[1] + ' cases' : '') +
        '). Logistic regression found the most cases overall. Its lead came entirely from December 2024.</div>'
      : '<div class="honesty-callout"><strong>Secondary budget comparison (' + Math.round(state.share * 100) + '%).</strong> The primary evaluation used a 10% review budget.</div>';

    return '<section class="ev-section" aria-label="Pooled three-date results">' +
      '<div class="section-head"><h2>Across all three cut-off dates · ' + num(total.slots) + ' checks per method</h2>' +
      '<p class="section-hint">' + num(total.decisions) + ' company-date decisions' + (comp.companies ? ' across ' + num(comp.companies) + ' distinct companies' : '') + '</p></div>' +
      '<p class="ev-lead">The blend and the latest-rate rule agreed on ' + num(total.shared) + ' of ' + num(total.slots) +
        ' checks. A random draw would find an average of ' + esc(fig(total.random, 2)) + ' of ' + num(total.events) +
        ' known crossings. ' + num(total.unknown) + ' reviews lacked a usable follow-up.</p>' +
      '<div class="table-wrap"><table class="data-table"><caption>Equal capacity on every date · companies may recur across dates</caption>' +
      '<thead><tr><th scope="col">Method</th><th scope="col">Found</th><th scope="col">Recall</th><th scope="col">Untracked in list</th><th scope="col">No earlier ≥25% (found / checked)</th></tr></thead>' +
      '<tbody>' + trs + '</tbody></table></div>' +
      '<p class="section-hint hint-spaced">The last column counts companies below 25% in every earlier filing shown (' + num(total.fresh) + ' observed crossings total). A method can find more of these cases simply by checking more companies in this group.</p>' +
      honesty + '</section>';
  }

  function exclusionsBlockHtml() {
    var x = cut().exclusions || { already_high: 0, short_or_irregular: 0, absent_or_stale: 0 };
    var eligible = rows().length, withheld = x.absent_or_stale + x.short_or_irregular;
    var universe = Math.max(1, eligible + x.already_high + withheld);
    var desc = 'Universe of ' + num(universe) + ' companies on ' + fmtDate(cut().date) + ': ' +
      num(eligible) + ' eligible, ' + num(x.already_high) + ' already at or above 25% late, ' + num(withheld) + ' withheld.';

    return '<section class="ev-section" aria-label="Excluded companies">' +
      '<div class="section-head"><h2>Who sits outside this early-warning list?</h2><p class="section-hint">' + num(withheld + x.already_high) + ' companies excluded on ' + esc(fmtDate(cut().date)) + '</p></div>' +
      '<figure data-picture class="excl-figure" role="img" aria-label="' + esc(desc) + '">' +
        '<div class="excl-bar" aria-hidden="true">' +
          '<div class="excl-seg-eligible" style="width:' + (eligible / universe * 100).toFixed(2) + '%"></div>' +
          '<div class="excl-seg-high" style="width:' + (x.already_high / universe * 100).toFixed(2) + '%"></div>' +
          '<div class="excl-seg-withhold" style="width:' + (withheld / universe * 100).toFixed(2) + '%"></div></div>' +
        '<div class="excl-breakdown">' +
          '<div class="excl-item"><div class="excl-label"><span class="excl-swatch excl-seg-eligible"></span>Eligible for review</div><div class="excl-num">' + num(eligible) + '</div><p class="excl-desc">2–4 consecutive usable filings and latest late share below 25%.</p></div>' +
          '<div class="excl-item"><div class="excl-label"><span class="excl-swatch excl-seg-high"></span>Already ≥25% late</div><div class="excl-num">' + num(x.already_high) + '</div><p class="excl-desc">These companies had already reached the threshold at the review date.</p></div>' +
          '<div class="excl-item"><div class="excl-label"><span class="excl-swatch excl-seg-withhold"></span>Insufficient history</div><div class="excl-num">' + num(withheld) + '</div><p class="excl-desc">' + num(x.absent_or_stale) + ' absent or stale, ' + num(x.short_or_irregular) + ' short or irregular. Request an update before comparing.</p></div>' +
        '</div></figure></section>';
  }

  function renderEvidence() {
    var all = rows(), k = reviewCount(), open = isRevealed(), singleHtml = '', results = null, randomExpected = 0;

    if (!open) {
      singleHtml = '<section class="ev-section"><div class="sealed-panel"><div><h2>Outcomes for ' + esc(fmtDate(cut().date)) + ' are hidden</h2>' +
        '<p>Comparison tables use reports filed after the cut-off date. Select “Reveal outcomes” to compare the five methods.</p></div>' +
        '<button type="button" class="btn-primary" id="reveal-evidence">Reveal ' + esc(fmtCutShort(cut().date)) + ' outcomes</button></div></section>';
    } else {
      var events = 0, unknownTotal = 0;
      all.forEach(function (r) { if (!r.outcome) unknownTotal++; else if (r.outcome.late >= LIMIT) events++; });
      results = METHODS.map(function (m) { var t = tallyCut(all, k, m.key); t.method = m; return t; });
      randomExpected = all.length ? (k * events / all.length) : 0;
      var gap = results[0].hits - results[1].hits;
      var verdict = gap === 0
        ? 'The blend and the latest-rate rule tied at ' + num(results[0].hits) + ' of ' + num(events) + ' known crossings.'
        : 'The original blend found ' + num(results[0].hits) + ' of ' + num(events) + ' known crossings — ' + num(Math.abs(gap)) + (gap > 0 ? ' more' : ' fewer') + ' than the latest-rate rule.';

      var dfOnly = all.filter(function (r) { return r.rank <= k && r.lastRank > k; });
      var ltOnly = all.filter(function (r) { return r.lastRank <= k && r.rank > k; });
      var dfHits = dfOnly.filter(function (r) { return r.outcome && r.outcome.late >= LIMIT; }).length;
      var dfUnk = dfOnly.filter(function (r) { return !r.outcome; }).length;
      var ltHits = ltOnly.filter(function (r) { return r.outcome && r.outcome.late >= LIMIT; }).length;
      var ltUnk = ltOnly.filter(function (r) { return !r.outcome; }).length;

      var barDesc = 'Known crossings found at ' + Math.round(state.share * 100) + '% budget (' + num(k) + ' checks) on ' + fmtDate(cut().date) + ': ' +
        results.map(function (t) { return t.method.label + ', ' + num(t.hits); }).join('; ') + '. Expected uniform random selection: ' + fig(randomExpected, 1) + '.';

      var trs = results.map(function (t, idx) {
        var tracked = t.picked - t.untracked;
        return '<tr' + (idx === 0 ? ' class="is-ours"' : '') + '><th scope="row">' + esc(t.method.label) + '<span class="cell-note">' + esc(t.method.note) + '</span></th>' +
          '<td>' + num(t.picked) + '</td><td><strong>' + num(t.hits) + '</strong></td><td>' + num(events - t.hits) + '</td><td>' + num(t.untracked) + '</td><td>' + esc(tracked ? pct(t.hits / tracked * 100) : '–') + '</td></tr>';
      }).join('');

      singleHtml = '<section class="ev-section" aria-label="Single-date outcome check">' +
        '<div class="section-head"><h2>' + esc(verdict) + '</h2><button type="button" class="btn-subtle" id="reveal-evidence">Hide outcomes</button></div>' +
        '<p class="section-hint">“Found” counts companies below 25% late on ' + esc(fmtDate(cut().date)) + ' whose next qualifying filing reached 25% or more. Each method gets ' + num(k) + ' checks. A random draw would find an average of ' + esc(fig(randomExpected, 1)) + '.</p>' +
        '<div class="ev-split"><figure data-picture class="bar-picture" role="img" aria-label="' + esc(barDesc) + '"><div id="evidence-bars"></div></figure>' +
          '<div class="swaps-panel"><h3>What changed at the review line?</h3><p>The blend and the latest-rate rule agreed on ' + num(k - dfOnly.length) + ' checks and differed on ' + num(dfOnly.length) + ' slots each.</p>' +
            '<div class="swap-pair">' +
              '<div class="swap-col"><div class="swap-col-head is-ours">Blend only (' + num(dfOnly.length) + ')</div><div class="swap-col-val">' + num(dfHits) + ' found</div><div class="swap-col-meta">' + num(dfUnk) + ' untracked</div></div>' +
              '<div class="swap-col"><div class="swap-col-head">Latest only (' + num(ltOnly.length) + ')</div><div class="swap-col-val">' + num(ltHits) + ' found</div><div class="swap-col-meta">' + num(ltUnk) + ' untracked</div></div>' +
            '</div><div class="swap-actions">' +
              '<button type="button" class="btn-subtle" data-jump-scope="new"><span>Inspect blend-only list</span><span aria-hidden="true">→</span></button>' +
              '<button type="button" class="btn-subtle" data-jump-scope="dropped"><span>Inspect Latest-only list</span><span aria-hidden="true">→</span></button>' +
            '</div></div></div>' +
        '<div class="table-wrap"><table class="data-table"><caption>' + num(events) + ' known crossings among ' + esc(companiesText(all.length)) + '; ' + num(unknownTotal) + ' untracked</caption>' +
          '<thead><tr><th scope="col">Method</th><th scope="col">Reviewed</th><th scope="col">Found</th><th scope="col">Missed</th><th scope="col">Untracked</th><th scope="col">Found / tracked</th></tr></thead>' +
          '<tbody>' + trs + '</tbody></table></div>' +
        '<p class="section-hint hint-spaced">Companies with missing outcomes still take a place. We count cases found and missed only when we know the outcome. Results may differ on another date.</p></section>';
    }

    $('panel-evidence').innerHTML =
      '<div class="evidence-sheet"><header class="ev-section"><h1 class="ev-title">Evidence &amp; method limits · ' + esc(fmtDate(cut().date)) + '</h1>' +
      '<p class="ev-lead">Each of the five methods selects ' + num(k) + ' of ' + num(all.length) + ' eligible companies.</p></header>' +
      singleHtml + (open ? pooledBlockHtml() : '') + exclusionsBlockHtml() +
      '<section class="ev-section" aria-label="Method rules and boundaries"><div class="ref-grid">' +
        '<div class="ref-col"><h2>How we ran the comparison</h2><ul class="ref-list">' + RULES_COPY.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul></div>' +
        '<div class="ref-col"><h2>What these figures cannot tell you</h2><ul class="ref-list">' + LIMITS_COPY.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>' +
      '</div></section>' +
      '<section class="ev-section source-block" aria-label="Data source and licence"><h2>Source &amp; Open Government Licence v3.0</h2>' +
        '<p>Statutory payment-practices filings from the UK Department for Business and Trade ' +
        '<a href="https://check-payment-practices.service.gov.uk/" target="_blank" rel="noopener noreferrer">Check payment practices service</a>, ' +
        'reused under the <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/" target="_blank" rel="noopener noreferrer">Open Government Licence v3.0</a>. ' +
        (data.asOf ? 'Public export through ' + esc(fmtDate(data.asOf)) + '. ' : '') + 'No UK government endorsement.</p></section></div>';

    if (open && results) drawEvidenceBars(results, randomExpected);
  }

  /* ---------- master render & actions ---------- */

  function renderAll() {
    renderStanding();
    renderList();
    renderDossier();
    renderEvidence();
  }

  function showTab(name, focusTab) {
    state.tab = name;
    document.body.dataset.view = name;
    var original = name === 'review' || name === 'evidence';
    document.querySelector('.original-bar').hidden = !original;
    $('standing-strip').hidden = !original;
    tabs.forEach(function (t) {
      var on = t === name, btn = $('tab-' + t);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
      btn.tabIndex = on ? 0 : -1;
      $('panel-' + t).hidden = !on;
      if (on && focusTab) btn.focus();
    });
    window.scrollTo(0, 0);
    if (name === 'review') drawHistoryChart();
    if (name === 'evidence') renderEvidence();
    document.dispatchEvent(new CustomEvent('duefold-view', {detail:name}));
  }

  function toggleReveal(triggerId) {
    var d = cut().date;
    state.revealed[d] = !state.revealed[d];
    renderAll();
    var target = triggerId ? $(triggerId) : null;
    if (target) target.focus({ preventScroll: true });
  }

  function setStatus(msg) { var el = $('note-status'); if (el) el.textContent = msg; }

  function copyNote() {
    var area = $('review-note');
    if (!area) return;
    function fallback() {
      area.focus(); area.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      setStatus(ok ? 'Note copied' : 'Copy blocked — text selected, press Ctrl+C or Cmd+C.');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(area.value).then(function () { setStatus('Note copied'); }, fallback);
    } else fallback();
  }

  function exportNote() {
    var area = $('review-note');
    if (!area) return;
    var row = selectedRow(), url = URL.createObjectURL(new Blob([area.value], { type: 'text/plain;charset=utf-8' }));
    var a = document.createElement('a');
    a.href = url;
    a.download = 'duefold-' + String(row.id).replace(/[^A-Za-z0-9]/g, '') + '-' + String(cut().date).replace(/[^0-9-]/g, '') + '.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    setStatus('Downloaded .txt file');
  }

  function applyScope(nextScope) {
    state.scope = nextScope;
    state.query = '';
    $('search-input').value = '';
    $('scope-select').value = nextScope;
    keepOrResetSelection();
    $('queue-list').scrollTop = 0;
    renderAll();
  }

  /* ---------- event wiring ---------- */

  renderCutControls();
  $('replay-controls').addEventListener('submit', function (e) { e.preventDefault(); });

  $('cut-group').addEventListener('change', function (e) {
    if (e.target.name !== 'cut') return;
    state.cut = Number(e.target.value);
    keepOrResetSelection();
    $('queue-list').scrollTop = 0;
    renderAll();
  });

  $('budget-group').addEventListener('change', function (e) {
    if (e.target.name !== 'share') return;
    state.share = Number(e.target.value);
    keepOrResetSelection();
    $('queue-list').scrollTop = 0;
    renderAll();
  });

  $('toggle-reveal').addEventListener('click', function () { toggleReveal('toggle-reveal'); });

  $('search-input').addEventListener('input', function () {
    state.query = this.value;
    keepOrResetSelection();
    $('queue-list').scrollTop = 0;
    renderStanding(); renderList(); renderDossier();
  });

  $('search-clear').addEventListener('click', function () {
    state.query = '';
    $('search-input').value = '';
    keepOrResetSelection();
    renderAll();
    $('search-input').focus();
  });

  $('scope-select').addEventListener('change', function () { applyScope(this.value); });

  document.addEventListener('click', function (e) {
    var quick = e.target.closest('[data-quick-scope]');
    if (!quick) return;
    var target = quick.getAttribute('data-quick-scope');
    applyScope(state.scope === target && !state.query.trim() ? 'rank' : target);
  });

  function turnPage(delta) {
    var found = listRows(), pages = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
    var next = Math.max(0, Math.min(pages - 1, state.page + delta));
    if (next === state.page) return;
    state.page = next;
    if (found[state.page * PAGE_SIZE]) state.id = found[state.page * PAGE_SIZE].id;
    $('queue-list').scrollTop = 0;
    renderList(); renderDossier();
    var btn = $('queue-list').querySelector('button[data-id]');
    if (btn) btn.focus();
  }

  $('page-prev').addEventListener('click', function () { turnPage(-1); });
  $('page-next').addEventListener('click', function () { turnPage(1); });

  function selectCompanyButton(btn, scrollIfNeeded) {
    var id = btn.getAttribute('data-id'), all = rows(), match = null;
    for (var i = 0; i < all.length; i++) if (String(all[i].id) === id) { match = all[i]; break; }
    if (!match) return;
    state.id = match.id;
    var btns = $('queue-list').querySelectorAll('button[data-id]');
    for (var j = 0; j < btns.length; j++) {
      if (btns[j] === btn) btns[j].setAttribute('aria-current', 'true');
      else btns[j].removeAttribute('aria-current');
    }
    renderDossier();
    if (!scrollIfNeeded) return;
    if (window.matchMedia('(max-width: 1039px)').matches) {
      $('dossier').scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
      var heading = $('company-heading');
      if (heading) heading.focus({ preventScroll: true });
    } else if ($('dossier').getBoundingClientRect && $('dossier').getBoundingClientRect().top < 110) {
      window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    }
  }

  $('queue-list').addEventListener('click', function (e) {
    var btn = e.target.closest('button[data-id]');
    if (btn) selectCompanyButton(btn, true);
  });

  $('queue-list').addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    var current = e.target.closest('button[data-id]');
    if (!current) return;
    var btns = Array.prototype.slice.call($('queue-list').querySelectorAll('button[data-id]'));
    var nextIdx = btns.indexOf(current) + (e.key === 'ArrowDown' ? 1 : -1);
    if (nextIdx >= 0 && nextIdx < btns.length) {
      e.preventDefault();
      btns[nextIdx].focus();
      selectCompanyButton(btns[nextIdx], false);
    }
  });

  $('dossier').addEventListener('click', function (e) {
    var presetSales = e.target.closest('[data-preset-sales]');
    if (presetSales) {
      state.cashSales = Number(presetSales.getAttribute('data-preset-sales'));
      if ($('cash-sales')) $('cash-sales').value = String(state.cashSales);
      updateCashOutput();
      return;
    }
    var presetDays = e.target.closest('[data-preset-days]');
    if (presetDays) {
      state.cashDays = Number(presetDays.getAttribute('data-preset-days'));
      if ($('cash-days')) $('cash-days').value = String(state.cashDays);
      updateCashOutput();
      return;
    }
    var btn = e.target.closest('button');
    if (!btn) return;
    if (btn.id === 'reveal-inline') toggleReveal('reveal-inline');
    else if (btn.id === 'copy-note') copyNote();
    else if (btn.id === 'export-note') exportNote();
    else if (btn.id === 'reset-note') {
      var row = selectedRow();
      delete state.notes[cut().date + '|' + row.id];
      if ($('review-note')) $('review-note').value = defaultNote(row);
      btn.disabled = true;
      setStatus('Draft reset');
    } else if (btn.id === 'back-to-list') {
      var active = $('queue-list').querySelector('[aria-current="true"]') || $('search-input');
      if (active) { active.scrollIntoView({ block: 'center' }); active.focus({ preventScroll: true }); }
    }
  });

  $('dossier').addEventListener('input', function (e) {
    if (e.target.id === 'review-note') {
      state.notes[cut().date + '|' + selectedRow().id] = e.target.value;
      if ($('reset-note')) $('reset-note').disabled = false;
      setStatus('');
    } else if (e.target.id === 'cash-sales') { state.cashSales = e.target.value; updateCashOutput(); }
    else if (e.target.id === 'cash-days') { state.cashDays = e.target.value; updateCashOutput(); }
  });

  $('panel-evidence').addEventListener('click', function (e) {
    var btn = e.target.closest('button');
    if (!btn) return;
    if (btn.id === 'reveal-evidence') toggleReveal('reveal-evidence');
    else if (btn.hasAttribute('data-jump-scope')) {
      applyScope(btn.getAttribute('data-jump-scope'));
      showTab('review', false);
      window.scrollTo(0, 0);
      var firstBtn = $('queue-list').querySelector('button[data-id]');
      if (firstBtn) firstBtn.focus({ preventScroll: true });
    }
  });

  var tabs = ['call', 'study', 'review', 'evidence'];
  tabs.forEach(function (name, i) {
    var tab = $('tab-' + name);
    tab.addEventListener('click', function () { showTab(name, false); });
    tab.addEventListener('keydown', function (e) {
      var next = {ArrowLeft: tabs[(i + tabs.length - 1) % tabs.length],
                  ArrowRight: tabs[(i+1) % tabs.length], Home: tabs[0], End: tabs[tabs.length-1]}[e.key];
      if (next) { e.preventDefault(); showTab(next, true); }
    });
  });

  var resizeTimer;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (state.tab === 'review') drawHistoryChart();
      else if (state.tab === 'evidence' && isRevealed()) renderEvidence();
    }, 120);
  });

  $('app').hidden = false;
  state.id = rows()[0].id;
  renderAll();
})();
