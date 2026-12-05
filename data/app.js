(() => {
  'use strict';

  const API_BASE =
    window.location.hostname.endsWith('.vercel.app') ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1'
      ? window.location.origin
      : 'https://mohammadshourovcom.vercel.app';

  const STORAGE_THEME_KEY = 'chess_tracker_theme';
  const COLLECT_BATCH_SIZE = 25;
  const FIRST_PAINT_ROWS = 100;
  const CHUNK_ROWS = 200;

  let renderRafId = null;

  const state = {
    date: null,
    todayDhaka: null,
    requiredMonths: [],
    availableDates: [],
    players: [],
    missingUsernames: [],
    stats: null,
    filter: 'all',
    search: '',
    sortKey: 'matches',
    sortDir: 'desc',
    collecting: false,
    paused: false,
    collectQueue: [],
    collectTotal: 0,
    collectDone: 0,
    collectFailed: 0,
    collectStartedAt: 0,
    sessionRunId: 0,
  };

  const els = {
    statusPill: document.getElementById('statusPill'),
    statusDot: document.getElementById('statusDot'),
    statusPillText: document.getElementById('statusPillText'),
    themeToggleBtn: document.getElementById('themeToggleBtn'),
    statDate: document.getElementById('statDate'),
    statCoverage: document.getElementById('statCoverage'),
    statTotalMatches: document.getElementById('statTotalMatches'),
    statArchiveHint: document.getElementById('statArchiveHint'),
    statActivePlayers: document.getElementById('statActivePlayers'),
    statZeroPlayers: document.getElementById('statZeroPlayers'),
    statMeanSd: document.getElementById('statMeanSd'),
    statActiveMean: document.getElementById('statActiveMean'),
    statTopPlayer: document.getElementById('statTopPlayer'),
    statMedianMax: document.getElementById('statMedianMax'),
    prevDayBtn: document.getElementById('prevDayBtn'),
    dateInput: document.getElementById('dateInput'),
    nextDayBtn: document.getElementById('nextDayBtn'),
    todayBtn: document.getElementById('todayBtn'),
    yesterdayBtn: document.getElementById('yesterdayBtn'),
    searchInput: document.getElementById('searchInput'),
    countAll: document.getElementById('countAll'),
    countPlayed: document.getElementById('countPlayed'),
    countZero: document.getElementById('countZero'),
    collectBtn: document.getElementById('collectBtn'),
    exportCsvBtn: document.getElementById('exportCsvBtn'),
    exportJsonBtn: document.getElementById('exportJsonBtn'),
    copyTsvBtn: document.getElementById('copyTsvBtn'),
    multiDayBtn: document.getElementById('multiDayBtn'),
    savedDatesBar: document.getElementById('savedDatesBar'),
    savedDatesChips: document.getElementById('savedDatesChips'),
    collectProgressPanel: document.getElementById('collectProgressPanel'),
    collectProgressText: document.getElementById('collectProgressText'),
    pauseResumeBtn: document.getElementById('pauseResumeBtn'),
    stopCollectBtn: document.getElementById('stopCollectBtn'),
    collectProgressFill: document.getElementById('collectProgressFill'),
    statsScopeHint: document.getElementById('statsScopeHint'),
    copyStatsBtn: document.getElementById('copyStatsBtn'),
    dsCollected: document.getElementById('dsCollected'),
    dsActive: document.getElementById('dsActive'),
    dsZero: document.getElementById('dsZero'),
    dsSum: document.getElementById('dsSum'),
    dsMeanAll: document.getElementById('dsMeanAll'),
    dsMeanActive: document.getElementById('dsMeanActive'),
    dsMedianIqr: document.getElementById('dsMedianIqr'),
    dsRange: document.getElementById('dsRange'),
    statusBanner: document.getElementById('statusBanner'),
    statusBannerText: document.getElementById('statusBannerText'),
    statusBannerClose: document.getElementById('statusBannerClose'),
    dataTable: document.getElementById('dataTable'),
    dataTableBody: document.getElementById('dataTableBody'),
    rowCountFooter: document.getElementById('rowCountFooter'),
    multiDayModal: document.getElementById('multiDayModal'),
    multiDayCloseBtn: document.getElementById('multiDayCloseBtn'),
    rangeFromInput: document.getElementById('rangeFromInput'),
    rangeToInput: document.getElementById('rangeToInput'),
    multiDayStatusNote: document.getElementById('multiDayStatusNote'),
    downloadWideCsvBtn: document.getElementById('downloadWideCsvBtn'),
    downloadLongCsvBtn: document.getElementById('downloadLongCsvBtn'),
    downloadPanelJsonBtn: document.getElementById('downloadPanelJsonBtn'),
  };

  function getDhakaToday() {
    return new Date(Date.now() + 6 * 3600 * 1000).toISOString().slice(0, 10);
  }

  function shiftIsoDate(dateStr, deltaDays) {
    const ms = Date.parse(`${dateStr}T00:00:00Z`);
    if (!Number.isFinite(ms)) return dateStr;
    return new Date(ms + deltaDays * 86400000).toISOString().slice(0, 10);
  }

  function escapeHtml(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtInt(n) {
    return typeof n === 'number' && Number.isFinite(n) ? n.toLocaleString('en-US') : '—';
  }

  function fmtNum(n) {
    return typeof n === 'number' && Number.isFinite(n) ? n.toFixed(2) : '—';
  }

  function applyTheme(theme) {
    const resolved = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', resolved);
    localStorage.setItem(STORAGE_THEME_KEY, resolved);
    els.themeToggleBtn.textContent = resolved === 'light' ? '🌙 Dark Sheet' : '☀ Light Sheet';
  }

  function showStatus(msg, tone = 'info') {
    els.statusBannerText.textContent = msg;
    els.statusBanner.classList.remove('is-success', 'is-error');
    if (tone === 'success') els.statusBanner.classList.add('is-success');
    if (tone === 'error') els.statusBanner.classList.add('is-error');
    els.statusBanner.hidden = false;
  }

  function hideStatus() {
    els.statusBanner.hidden = true;
  }

  async function apiFetch(path, options = {}) {
    const headers = new Headers(options.headers || {});
    if (options.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.ok === false) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    return data;
  }

  function roundNum(val, digits = 2) {
    if (val === null || val === undefined || !Number.isFinite(val)) return null;
    const f = Math.pow(10, digits);
    return Math.round(val * f) / f;
  }

  function percentileSorted(sorted, p) {
    if (!sorted.length) return null;
    if (sorted.length === 1) return sorted[0];
    const idx = (sorted.length - 1) * p;
    const lo = Math.floor(idx);
    const hi = Math.ceil(idx);
    if (lo === hi) return sorted[lo];
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
  }

  function recomputeStatsFromPlayers(players) {
    const collected = [];
    const active = [];
    let totalMatches = 0;
    let topPlayer = null;

    for (const p of players) {
      if (typeof p.matches !== 'number' || !Number.isFinite(p.matches)) continue;
      collected.push(p.matches);
      totalMatches += p.matches;
      if (p.matches > 0) active.push(p.matches);
      if (
        !topPlayer ||
        p.matches > topPlayer.matches ||
        (p.matches === topPlayer.matches && p.username < topPlayer.username)
      ) {
        topPlayer = {
          username: p.username,
          displayName: p.displayName || p.username,
          matches: p.matches,
        };
      }
    }

    collected.sort((a, b) => a - b);
    active.sort((a, b) => a - b);

    const nAll = collected.length;
    const nActive = active.length;
    const meanAll = nAll > 0 ? totalMatches / nAll : null;
    const meanActive = nActive > 0 ? totalMatches / nActive : null;
    const sdAll =
      nAll > 1 && meanAll !== null
        ? Math.sqrt(collected.reduce((a, x) => a + Math.pow(x - meanAll, 2), 0) / (nAll - 1))
        : null;
    const sdActive =
      nActive > 1 && meanActive !== null
        ? Math.sqrt(active.reduce((a, x) => a + Math.pow(x - meanActive, 2), 0) / (nActive - 1))
        : null;
    const q1Active = percentileSorted(active, 0.25);
    const q3Active = percentileSorted(active, 0.75);

    return {
      totalPlayers: players.length,
      collectedPlayers: nAll,
      pendingPlayers: players.length - nAll,
      activePlayers: nActive,
      zeroPlayers: nAll - nActive,
      activeRatePct: nAll > 0 ? roundNum((nActive / nAll) * 100, 1) : 0,
      totalMatches,
      meanAll: roundNum(meanAll, 2),
      sdAll: roundNum(sdAll, 2),
      medianAll: roundNum(percentileSorted(collected, 0.5), 2),
      meanActive: roundNum(meanActive, 2),
      sdActive: roundNum(sdActive, 2),
      medianActive: roundNum(percentileSorted(active, 0.5), 2),
      q1Active: roundNum(q1Active, 2),
      q3Active: roundNum(q3Active, 2),
      iqrActive: q1Active !== null && q3Active !== null ? roundNum(q3Active - q1Active, 2) : null,
      minMatches: nAll > 0 ? collected[0] : null,
      maxMatches: nAll > 0 ? collected[nAll - 1] : null,
      topPlayer,
    };
  }

  function getFilteredAndSortedPlayers() {
    const q = state.search.trim().toLowerCase();
    let rows = state.players;

    if (q) {
      rows = rows.filter(
        (p) =>
          p.username.toLowerCase().includes(q) ||
          (p.displayName && p.displayName.toLowerCase().includes(q))
      );
    }

    if (state.filter === 'played') {
      rows = rows.filter((p) => typeof p.matches === 'number' && p.matches >= 1);
    } else if (state.filter === 'zero') {
      rows = rows.filter((p) => p.matches === 0);
    }

    const key = state.sortKey;
    const dir = state.sortDir === 'asc' ? 1 : -1;

    return [...rows].sort((a, b) => {
      if (key === 'username' || key === 'displayName' || key === 'source') {
        const va = String(a[key] || '').toLowerCase();
        const vb = String(b[key] || '').toLowerCase();
        return va.localeCompare(vb) * dir || a.username.localeCompare(b.username);
      }

      const va = a.matches === null || a.matches === undefined ? null : Number(a.matches);
      const vb = b.matches === null || b.matches === undefined ? null : Number(b.matches);
      if (va === null && vb === null) return a.username.localeCompare(b.username);
      if (va === null) return 1;
      if (vb === null) return -1;
      if (va === vb) return a.username.localeCompare(b.username);
      return (va - vb) * dir;
    });
  }

  function renderSummary() {
    const s = state.stats || recomputeStatsFromPlayers(state.players);
    state.stats = s;

    els.statDate.textContent = state.date || '—';
    els.statCoverage.textContent = `${fmtInt(s.collectedPlayers)} / ${fmtInt(s.totalPlayers)} collected`;
    els.statTotalMatches.textContent = fmtInt(s.totalMatches);
    els.statArchiveHint.textContent =
      state.requiredMonths.length > 0 ? `Archive(s): ${state.requiredMonths.join(', ')}` : '—';
    els.statActivePlayers.textContent = `${fmtInt(s.activePlayers)} (${s.activeRatePct ?? 0}%)`;
    els.statZeroPlayers.textContent = `0 matches: ${fmtInt(s.zeroPlayers)}`;
    els.statMeanSd.textContent =
      s.meanAll !== null ? `${fmtNum(s.meanAll)} ± ${fmtNum(s.sdAll)}` : '—';
    els.statActiveMean.textContent =
      s.meanActive !== null ? `Active avg: ${fmtNum(s.meanActive)}` : 'Active avg: —';
    els.statTopPlayer.textContent = s.topPlayer
      ? `@${s.topPlayer.username} (${s.topPlayer.matches})`
      : '—';
    els.statMedianMax.textContent =
      s.maxMatches !== null
        ? `Median (active): ${s.medianActive ?? '—'} · Max: ${s.maxMatches}`
        : '—';

    els.countAll.textContent = fmtInt(state.players.length);
    els.countPlayed.textContent = fmtInt(s.activePlayers);
    els.countZero.textContent = fmtInt(s.zeroPlayers);

    // Status pill
    if (state.collecting) {
      els.statusDot.className = 'dot warn';
      els.statusPillText.textContent = `Collecting ${fmtInt(s.collectedPlayers)} / ${fmtInt(s.totalPlayers)}`;
    } else if (s.totalPlayers > 0 && s.pendingPlayers === 0) {
      els.statusDot.className = 'dot ok';
      els.statusPillText.textContent = `Complete (${fmtInt(s.totalPlayers)}/${fmtInt(s.totalPlayers)})`;
    } else if (s.totalPlayers > 0) {
      els.statusDot.className = 'dot warn';
      els.statusPillText.textContent = `Collected ${fmtInt(s.collectedPlayers)} / ${fmtInt(s.totalPlayers)}`;
    } else {
      els.statusDot.className = 'dot';
      els.statusPillText.textContent = 'Ready';
    }

    // Descriptive stats panel
    els.statsScopeHint.textContent = `(${state.date || '—'} · Asia/Dhaka · N=${fmtInt(s.collectedPlayers)})`;
    els.dsCollected.textContent = `${fmtInt(s.collectedPlayers)} / ${fmtInt(s.totalPlayers)}`;
    els.dsActive.textContent = `${fmtInt(s.activePlayers)} (${s.activeRatePct ?? 0}%)`;
    els.dsZero.textContent = fmtInt(s.zeroPlayers);
    els.dsSum.textContent = fmtInt(s.totalMatches);
    els.dsMeanAll.textContent = s.meanAll !== null ? `${fmtNum(s.meanAll)} ± ${fmtNum(s.sdAll)}` : '—';
    els.dsMeanActive.textContent = s.meanActive !== null ? `${fmtNum(s.meanActive)} ± ${fmtNum(s.sdActive)}` : '—';
    els.dsMedianIqr.textContent =
      s.medianActive !== null ? `${s.medianActive} / ${s.iqrActive ?? '—'}` : '—';
    els.dsRange.textContent =
      s.minMatches !== null ? `${s.minMatches} – ${s.maxMatches}` : '—';

    // Nav day bounds
    if (state.todayDhaka && state.date) {
      els.nextDayBtn.disabled = state.date >= state.todayDhaka;
      els.dateInput.max = state.todayDhaka;
    }

    renderSavedDates();
  }

  function renderSavedDates() {
    if (!state.availableDates || state.availableDates.length === 0) {
      els.savedDatesBar.hidden = true;
      return;
    }
    els.savedDatesBar.hidden = false;
    const recent = state.availableDates.slice(0, 14);
    els.savedDatesChips.innerHTML = recent
      .map(
        (d) =>
          `<button type="button" class="date-chip${d === state.date ? ' is-active' : ''}" data-date="${escapeHtml(d)}">${escapeHtml(d)}</button>`
      )
      .join('');
  }

  function updateSortHeaders() {
    els.dataTable.querySelectorAll('thead th.sortable').forEach((th) => {
      const ind = th.querySelector('.sort-ind');
      if (th.dataset.sort === state.sortKey) {
        th.classList.add('is-sorted');
        if (ind) ind.textContent = state.sortDir === 'asc' ? '▲' : '▼';
      } else {
        th.classList.remove('is-sorted');
        if (ind) ind.textContent = '';
      }
    });
  }

  function formatSourceBadge(source) {
    if (source === 'archive') return '<span class="source-badge source-archive">Chess.com Archive</span>';
    if (source === 'snapshot') return '<span class="source-badge source-snapshot">Daily Snapshot</span>';
    return '<span class="source-badge source-pending">Pending</span>';
  }

  function formatMatchesCell(matches) {
    if (matches === null || matches === undefined) {
      return '<span class="matches-pending">—</span>';
    }
    if (matches === 0) {
      return '<span class="matches-zero">0</span>';
    }
    return `<span class="matches-num">${matches}</span>`;
  }

  function buildRowHtml(p, idx) {
    const profileUrl = `https://www.chess.com/member/${encodeURIComponent(p.username)}`;
    return `
      <tr>
        <td class="col-idx">${idx + 1}</td>
        <td class="col-user">
          <a class="user-link" href="${escapeHtml(profileUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(p.username)} ↗</a>
        </td>
        <td class="col-name" title="${escapeHtml(p.displayName)}">${escapeHtml(p.displayName)}</td>
        <td class="col-date">${escapeHtml(p.date || state.date || '—')}</td>
        <td class="col-matches">${formatMatchesCell(p.matches)}</td>
        <td class="col-source">${formatSourceBadge(p.source)}</td>
      </tr>
    `;
  }

  function renderTable() {
    if (renderRafId !== null) {
      cancelAnimationFrame(renderRafId);
      renderRafId = null;
    }

    updateSortHeaders();
    const rows = getFilteredAndSortedPlayers();

    if (state.players.length === 0) {
      els.dataTableBody.innerHTML =
        '<tr><td colspan="6" class="empty-cell">No players found in database.</td></tr>';
      els.rowCountFooter.textContent = '0 rows';
      return;
    }

    if (rows.length === 0) {
      els.dataTableBody.innerHTML =
        '<tr><td colspan="6" class="empty-cell">No players match the current filter.</td></tr>';
      els.rowCountFooter.textContent = `0 of ${state.players.length} rows`;
      return;
    }

    els.rowCountFooter.textContent =
      rows.length === state.players.length
        ? `${rows.length.toLocaleString('en-US')} players`
        : `${rows.length.toLocaleString('en-US')} of ${state.players.length.toLocaleString('en-US')} players`;

    const firstSlice = rows.slice(0, FIRST_PAINT_ROWS);
    els.dataTableBody.innerHTML = firstSlice.map((p, i) => buildRowHtml(p, i)).join('');

    if (rows.length > FIRST_PAINT_ROWS) {
      let cursor = FIRST_PAINT_ROWS;
      const appendChunk = () => {
        const end = Math.min(cursor + CHUNK_ROWS, rows.length);
        let html = '';
        for (let i = cursor; i < end; i += 1) {
          html += buildRowHtml(rows[i], i);
        }
        els.dataTableBody.insertAdjacentHTML('beforeend', html);
        cursor = end;
        if (cursor < rows.length) {
          renderRafId = requestAnimationFrame(appendChunk);
        } else {
          renderRafId = null;
        }
      };
      renderRafId = requestAnimationFrame(appendChunk);
    }
  }

  function updateProgressUI() {
    if (!state.collecting) {
      els.collectProgressPanel.hidden = true;
      return;
    }
    els.collectProgressPanel.hidden = false;
    const pct = state.collectTotal > 0 ? Math.min(100, Math.round((state.collectDone / state.collectTotal) * 100)) : 0;
    els.collectProgressFill.style.width = `${pct}%`;

    let etaTxt = '';
    if (state.collectDone > 0 && state.collectDone < state.collectTotal) {
      const elapsedSec = (Date.now() - state.collectStartedAt) / 1000;
      const rate = state.collectDone / Math.max(0.5, elapsedSec);
      const remSec = Math.round((state.collectTotal - state.collectDone) / Math.max(0.1, rate));
      const m = Math.floor(remSec / 60);
      const s = remSec % 60;
      etaTxt = m > 0 ? ` · ~${m}m ${s}s left` : ` · ~${s}s left`;
    }
    const monthLabel = state.requiredMonths.join(', ');
    const failTxt = state.collectFailed > 0 ? ` · ${state.collectFailed} skipped` : '';
    const stateLabel = state.paused ? 'Paused' : 'Collecting';
    els.collectProgressText.textContent =
      `${stateLabel} (${monthLabel}): ${fmtInt(state.collectDone)} / ${fmtInt(state.collectTotal)} players (${pct}%)${failTxt}${etaTxt}`;
    els.pauseResumeBtn.textContent = state.paused ? '▶ Resume' : '⏸ Pause';
  }

  async function runCollection(usernames, { forceRefresh = false } = {}) {
    if (!usernames.length) return;
    const runId = ++state.sessionRunId;
    state.collecting = true;
    state.paused = false;
    state.collectQueue = [...usernames];
    state.collectTotal = usernames.length;
    state.collectDone = 0;
    state.collectFailed = 0;
    state.collectStartedAt = Date.now();
    els.collectBtn.disabled = true;

    const playerMap = new Map(state.players.map((p) => [p.username, p]));
    const targetDate = state.date;

    updateProgressUI();
    renderSummary();

    let cursor = 0;
    while (cursor < state.collectQueue.length) {
      if (state.sessionRunId !== runId) return;
      if (state.paused) {
        await new Promise((r) => setTimeout(r, 250));
        continue;
      }

      const slice = state.collectQueue.slice(cursor, cursor + COLLECT_BATCH_SIZE);
      cursor += slice.length;

      try {
        const res = await apiFetch('/api/chess-players', {
          method: 'POST',
          body: JSON.stringify({
            action: 'collect_matches',
            date: targetDate,
            usernames: slice,
            forceRefresh,
          }),
        });

        for (const item of res.updatedPlayers || []) {
          const row = playerMap.get(item.username);
          if (row) {
            row.matches = item.matches;
            row.source = item.source || 'archive';
          }
        }
        state.collectDone += slice.length;
        state.collectFailed += res.failedCount || 0;
      } catch (err) {
        state.collectDone += slice.length;
        state.collectFailed += slice.length;
        showStatus(`Batch note: ${err.message} (continuing remaining players…)`, 'error');
      }

      if (state.sessionRunId !== runId) return;
      renderSummary();
      renderTable();
      updateProgressUI();
    }

    state.collecting = false;
    els.collectBtn.disabled = false;
    updateProgressUI();
    await loadDateDataset(targetDate, { autoCollect: false });
    showStatus(
      `Collection complete for ${targetDate}: ${fmtInt(state.stats?.collectedPlayers || 0)} / ${fmtInt(state.players.length)} players ready to export.`,
      'success'
    );
  }

  async function loadDateDataset(targetDate = null, { autoCollect = true } = {}) {
    state.sessionRunId += 1;
    state.collecting = false;
    state.paused = false;
    updateProgressUI();
    hideStatus();

    els.statusDot.className = 'dot warn';
    els.statusPillText.textContent = 'Loading date…';
    els.collectBtn.disabled = true;
    els.dataTableBody.innerHTML =
      '<tr><td colspan="6" class="empty-cell">Loading dataset from database…</td></tr>';

    try {
      const qs = targetDate ? `&date=${encodeURIComponent(targetDate)}` : '';
      const data = await apiFetch(`/api/chess-players?data=1${qs}`);
      state.date = data.date;
      state.todayDhaka = data.todayDhaka;
      state.requiredMonths = data.requiredMonths || [];
      state.availableDates = data.availableDates || [];
      state.players = data.players || [];
      state.missingUsernames = data.missingUsernames || [];
      state.stats = data.stats || null;

      els.dateInput.value = state.date;
      if (!els.rangeToInput.value) els.rangeToInput.value = state.date;
      if (!els.rangeFromInput.value) els.rangeFromInput.value = shiftIsoDate(state.date, -4);

      renderSummary();
      renderTable();

      els.collectBtn.disabled = false;
      els.collectBtn.textContent =
        state.missingUsernames.length > 0
          ? `↻ Fetch Missing (${state.missingUsernames.length})`
          : '↻ Refresh Live Date';

      if (autoCollect && state.missingUsernames.length > 0) {
        await runCollection(state.missingUsernames, { forceRefresh: false });
      }
    } catch (err) {
      els.statusDot.className = 'dot err';
      els.statusPillText.textContent = 'Error loading';
      els.collectBtn.disabled = false;
      showStatus(`Failed to load dataset: ${err.message}`, 'error');
      els.dataTableBody.innerHTML =
        `<tr><td colspan="6" class="empty-cell">${escapeHtml(err.message)}</td></tr>`;
    }
  }

  // Export Helpers
  function buildCsvString(headers, rows) {
    const csvCell = (val) => {
      const s = String(val ?? '');
      if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
      return s;
    };
    const lines = [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))];
    return '\uFEFF' + lines.join('\r\n');
  }

  function triggerDownload(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function exportSingleCsv() {
    const rows = getFilteredAndSortedPlayers();
    const headers = ['rank', 'username', 'display_name', 'date_dhaka', 'matches_played', 'source'];
    const dataRows = rows.map((p, i) => [
      i + 1,
      p.username,
      p.displayName,
      p.date || state.date,
      p.matches ?? '',
      p.source,
    ]);
    triggerDownload(
      `chess-matches-${state.date || 'export'}.csv`,
      buildCsvString(headers, dataRows),
      'text/csv;charset=utf-8;'
    );
  }

  function exportSingleJson() {
    const rows = getFilteredAndSortedPlayers();
    const payload = {
      meta: {
        date: state.date,
        timezone: 'Asia/Dhaka (UTC+06:00)',
        filter: state.filter,
        exportedAt: new Date().toISOString(),
        descriptiveStats: recomputeStatsFromPlayers(rows),
      },
      players: rows.map((p, i) => ({
        rank: i + 1,
        username: p.username,
        displayName: p.displayName,
        date: p.date || state.date,
        matchesPlayed: p.matches,
        source: p.source,
      })),
    };
    triggerDownload(
      `chess-matches-${state.date || 'export'}.json`,
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8;'
    );
  }

  async function copyTsvToClipboard() {
    const rows = getFilteredAndSortedPlayers();
    const lines = [
      ['username', 'display_name', 'date_dhaka', 'matches_played'].join('\t'),
      ...rows.map((p) => [p.username, p.displayName, p.date || state.date, p.matches ?? ''].join('\t')),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      showStatus(`Copied ${fmtInt(rows.length)} rows (TSV) to clipboard for Excel / R / SPSS.`, 'success');
    } catch (_) {
      showStatus('Clipboard permission denied; use Export CSV instead.', 'error');
    }
  }

  async function copyStatsSummary() {
    const s = state.stats;
    if (!s) return;
    const text = [
      `Dataset Date (Asia/Dhaka): ${state.date}`,
      `Sample Size N (Collected): ${s.collectedPlayers} / ${s.totalPlayers}`,
      `Active Players (>=1 match): ${s.activePlayers} (${s.activeRatePct}%)`,
      `Inactive Players (0 matches): ${s.zeroPlayers}`,
      `Total Matches Played (Sum): ${s.totalMatches}`,
      `Mean +/- SD (All N): ${s.meanAll ?? 'NA'} +/- ${s.sdAll ?? 'NA'} (Median: ${s.medianAll ?? 'NA'})`,
      `Mean +/- SD (Active): ${s.meanActive ?? 'NA'} +/- ${s.sdActive ?? 'NA'} (Median: ${s.medianActive ?? 'NA'}, IQR: ${s.iqrActive ?? 'NA'})`,
      `Range (Min - Max): ${s.minMatches ?? 'NA'} - ${s.maxMatches ?? 'NA'}`,
      `Top Active Player: ${s.topPlayer ? `@${s.topPlayer.username} (${s.topPlayer.matches})` : 'NA'}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      showStatus('Copied descriptive statistics summary to clipboard.', 'success');
    } catch (_) {
      showStatus('Clipboard permission denied.', 'error');
    }
  }

  // Multi-Day Panel Exports
  async function handleMultiDayExport(format) {
    const from = els.rangeFromInput.value;
    const to = els.rangeToInput.value;
    if (!from || !to) {
      els.multiDayStatusNote.textContent = 'Please select both From and To dates.';
      return;
    }

    els.downloadWideCsvBtn.disabled = true;
    els.downloadLongCsvBtn.disabled = true;
    els.downloadPanelJsonBtn.disabled = true;
    els.multiDayStatusNote.textContent = `Fetching stored dataset for ${from} to ${to}…`;

    try {
      const panel = await apiFetch(
        `/api/chess-players?data=1&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
      );

      if (format === 'wide') {
        const headers = ['username', 'display_name', ...panel.dates, 'period_total', 'days_collected'];
        const dataRows = panel.rows.map((r) => [
          r.username,
          r.displayName,
          ...panel.dates.map((d) => (r.counts[d] === null ? '' : r.counts[d])),
          r.periodTotal,
          r.coveredDays,
        ]);
        triggerDownload(
          `chess-matches-panel-wide-${panel.from}-to-${panel.to}.csv`,
          buildCsvString(headers, dataRows),
          'text/csv;charset=utf-8;'
        );
      } else if (format === 'long') {
        const headers = ['username', 'display_name', 'date_dhaka', 'matches_played'];
        const dataRows = [];
        for (const r of panel.rows) {
          for (const d of panel.dates) {
            dataRows.push([r.username, r.displayName, d, r.counts[d] === null ? '' : r.counts[d]]);
          }
        }
        triggerDownload(
          `chess-matches-panel-long-${panel.from}-to-${panel.to}.csv`,
          buildCsvString(headers, dataRows),
          'text/csv;charset=utf-8;'
        );
      } else {
        triggerDownload(
          `chess-matches-panel-${panel.from}-to-${panel.to}.json`,
          JSON.stringify(panel, null, 2),
          'application/json;charset=utf-8;'
        );
      }

      els.multiDayStatusNote.textContent =
        `Exported ${fmtInt(panel.rows.length)} players × ${panel.dates.length} day(s) (${panel.from} to ${panel.to}).`;
    } catch (err) {
      els.multiDayStatusNote.textContent = `Export failed: ${err.message}`;
    } finally {
      els.downloadWideCsvBtn.disabled = false;
      els.downloadLongCsvBtn.disabled = false;
      els.downloadPanelJsonBtn.disabled = false;
    }
  }

  // Event Listeners
  els.themeToggleBtn.addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme');
    applyTheme(cur === 'light' ? 'dark' : 'light');
  });

  els.dateInput.addEventListener('change', () => {
    if (els.dateInput.value) loadDateDataset(els.dateInput.value, { autoCollect: true });
  });

  els.prevDayBtn.addEventListener('click', () => {
    const cur = state.date || getDhakaToday();
    loadDateDataset(shiftIsoDate(cur, -1), { autoCollect: true });
  });

  els.nextDayBtn.addEventListener('click', () => {
    const cur = state.date || getDhakaToday();
    const next = shiftIsoDate(cur, 1);
    if (!state.todayDhaka || next <= state.todayDhaka) {
      loadDateDataset(next, { autoCollect: true });
    }
  });

  els.todayBtn.addEventListener('click', () => {
    loadDateDataset(state.todayDhaka || getDhakaToday(), { autoCollect: true });
  });

  els.yesterdayBtn.addEventListener('click', () => {
    const today = state.todayDhaka || getDhakaToday();
    loadDateDataset(shiftIsoDate(today, -1), { autoCollect: true });
  });

  els.searchInput.addEventListener('input', (e) => {
    state.search = e.target.value;
    renderTable();
  });

  document.querySelectorAll('.pill-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.filter = btn.dataset.filter || 'all';
      document.querySelectorAll('.pill-btn').forEach((b) => {
        b.classList.toggle('is-active', b === btn);
      });
      renderTable();
    });
  });

  els.savedDatesChips.addEventListener('click', (e) => {
    const chip = e.target.closest('.date-chip');
    if (chip && chip.dataset.date && chip.dataset.date !== state.date) {
      loadDateDataset(chip.dataset.date, { autoCollect: true });
    }
  });

  els.collectBtn.addEventListener('click', () => {
    if (state.collecting) return;
    if (state.missingUsernames.length > 0) {
      runCollection(state.missingUsernames, { forceRefresh: false });
    } else {
      const allUsers = state.players.map((p) => p.username);
      runCollection(allUsers, { forceRefresh: true });
    }
  });

  els.pauseResumeBtn.addEventListener('click', () => {
    state.paused = !state.paused;
    updateProgressUI();
  });

  els.stopCollectBtn.addEventListener('click', () => {
    state.sessionRunId += 1;
    state.collecting = false;
    state.paused = false;
    els.collectBtn.disabled = false;
    updateProgressUI();
    renderSummary();
    showStatus('Collection stopped. Already fetched players remain saved in database.');
  });

  els.dataTable.querySelectorAll('thead th.sortable').forEach((th) => {
    th.addEventListener('click', () => {
      const key = th.dataset.sort;
      if (state.sortKey === key) {
        state.sortDir = state.sortDir === 'desc' ? 'asc' : 'desc';
      } else {
        state.sortKey = key;
        state.sortDir = key === 'matches' ? 'desc' : 'asc';
      }
      renderTable();
    });
  });

  els.exportCsvBtn.addEventListener('click', exportSingleCsv);
  els.exportJsonBtn.addEventListener('click', exportSingleJson);
  els.copyTsvBtn.addEventListener('click', copyTsvToClipboard);
  els.copyStatsBtn.addEventListener('click', copyStatsSummary);
  els.statusBannerClose.addEventListener('click', hideStatus);

  els.multiDayBtn.addEventListener('click', () => {
    if (state.date && !els.rangeToInput.value) els.rangeToInput.value = state.date;
    if (state.date && !els.rangeFromInput.value) els.rangeFromInput.value = shiftIsoDate(state.date, -4);
    els.multiDayModal.hidden = false;
  });
  els.multiDayCloseBtn.addEventListener('click', () => {
    els.multiDayModal.hidden = true;
  });
  els.multiDayModal.addEventListener('click', (e) => {
    if (e.target === els.multiDayModal) els.multiDayModal.hidden = true;
  });
  els.downloadWideCsvBtn.addEventListener('click', () => handleMultiDayExport('wide'));
  els.downloadLongCsvBtn.addEventListener('click', () => handleMultiDayExport('long'));
  els.downloadPanelJsonBtn.addEventListener('click', () => handleMultiDayExport('json'));

  // Boot
  applyTheme(localStorage.getItem(STORAGE_THEME_KEY) || 'dark');
  const params = new URLSearchParams(window.location.search);
  const initialDate = params.get('date') || null;
  loadDateDataset(initialDate, { autoCollect: true });
})();
