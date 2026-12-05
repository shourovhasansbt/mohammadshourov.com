(() => {
  'use strict';

  const API_BASE =
    window.location.hostname.endsWith('.vercel.app') ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1'
      ? window.location.origin
      : 'https://mohammadshourovcom.vercel.app';

  const STORAGE_PASSCODE_KEY = 'chess_tracker_admin_passcode';
  const STORAGE_THEME_KEY = 'chess_tracker_theme';
  const STORAGE_CACHE_KEY = 'chess_tracker_sheet_cache_v3';
  const FIRST_PAINT_ROWS = 80;
  const CHUNK_ROWS = 160;

  let renderRafId = null;

  const state = {
    players: [],
    todayDhaka: null,
    activeDate: null,
    lastSync: null,
    summary: null,
    search: '',
    moverFilter: 'all',
    sortKey: 'rapidRank',
    sortDir: 'asc',
    adminPasscode: localStorage.getItem(STORAGE_PASSCODE_KEY) || '',
    busy: false,
    pendingAfterUnlock: null,
    activeHistory: null,
  };

  const els = {
    themeToggleBtn: document.getElementById('themeToggleBtn'),
    adminToggleBtn: document.getElementById('adminToggleBtn'),
    lastSyncPill: document.getElementById('lastSyncPill'),
    lastSyncDot: document.getElementById('lastSyncDot'),
    lastSyncText: document.getElementById('lastSyncText'),
    statTotalPlayers: document.getElementById('statTotalPlayers'),
    todayDateLabel: document.getElementById('todayDateLabel'),
    statSyncedToday: document.getElementById('statSyncedToday'),
    statActiveDate: document.getElementById('statActiveDate'),
    statRatedCounts: document.getElementById('statRatedCounts'),
    statTotalMatches: document.getElementById('statTotalMatches'),
    formatsGrid: document.getElementById('formatsGrid'),
    rapidRatedHint: document.getElementById('rapidRatedHint'),
    blitzRatedHint: document.getElementById('blitzRatedHint'),
    bulletRatedHint: document.getElementById('bulletRatedHint'),
    rapidLeaderBtn: document.getElementById('rapidLeaderBtn'),
    rapidGainerBtn: document.getElementById('rapidGainerBtn'),
    rapidLoserBtn: document.getElementById('rapidLoserBtn'),
    blitzLeaderBtn: document.getElementById('blitzLeaderBtn'),
    blitzGainerBtn: document.getElementById('blitzGainerBtn'),
    blitzLoserBtn: document.getElementById('blitzLoserBtn'),
    bulletLeaderBtn: document.getElementById('bulletLeaderBtn'),
    bulletGainerBtn: document.getElementById('bulletGainerBtn'),
    bulletLoserBtn: document.getElementById('bulletLoserBtn'),
    searchInput: document.getElementById('searchInput'),
    refreshViewBtn: document.getElementById('refreshViewBtn'),
    exportCsvBtn: document.getElementById('exportCsvBtn'),
    adminControls: document.getElementById('adminControls'),
    quickAddForm: document.getElementById('quickAddForm'),
    quickAddInput: document.getElementById('quickAddInput'),
    bdOnlyCheckbox: document.getElementById('bdOnlyCheckbox'),
    quickAddBtn: document.getElementById('quickAddBtn'),
    bulkToggleBtn: document.getElementById('bulkToggleBtn'),
    bulkPanel: document.getElementById('bulkPanel'),
    bulkCloseBtn: document.getElementById('bulkCloseBtn'),
    bulkTextarea: document.getElementById('bulkTextarea'),
    bulkCountHint: document.getElementById('bulkCountHint'),
    bulkSubmitBtn: document.getElementById('bulkSubmitBtn'),
    syncAllBtn: document.getElementById('syncAllBtn'),
    statusBanner: document.getElementById('statusBanner'),
    statusBannerText: document.getElementById('statusBannerText'),
    statusBannerClose: document.getElementById('statusBannerClose'),
    ratingTable: document.getElementById('ratingTable'),
    ratingTableBody: document.getElementById('ratingTableBody'),
    rowCountFooter: document.getElementById('rowCountFooter'),
    passcodeModal: document.getElementById('passcodeModal'),
    passcodeForm: document.getElementById('passcodeForm'),
    passcodeInput: document.getElementById('passcodeInput'),
    passcodeError: document.getElementById('passcodeError'),
    passcodeCloseBtn: document.getElementById('passcodeCloseBtn'),
    passcodeCancelBtn: document.getElementById('passcodeCancelBtn'),
    passcodeSubmitBtn: document.getElementById('passcodeSubmitBtn'),
    historyModal: document.getElementById('historyModal'),
    historyAvatar: document.getElementById('historyAvatar'),
    historyAvatarFallback: document.getElementById('historyAvatarFallback'),
    historyModalTitle: document.getElementById('historyModalTitle'),
    historySubtitle: document.getElementById('historySubtitle'),
    historyCsvBtn: document.getElementById('historyCsvBtn'),
    historyCloseBtn: document.getElementById('historyCloseBtn'),
    historyTableBody: document.getElementById('historyTableBody'),
  };

  function safeHttpUrl(url) {
    if (!url || typeof url !== 'string') return '';
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.href;
      }
    } catch (_) {
      return '';
    }
    return '';
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getInitials(name, username) {
    const src = (name || username || '?').trim();
    const parts = src.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return src.slice(0, 2).toUpperCase();
  }

  function formatDhakaTime(isoString) {
    if (!isoString) return '—';
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '—';
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dhaka',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(d);
  }

  function formatRankHtml(rank, rankDelta, refDate) {
    if (rank === null || rank === undefined) {
      return '<span class="rating-empty">—</span>';
    }
    const topClass = rank <= 3 ? ' rank-top' : '';
    let deltaHtml = '';
    if (typeof rankDelta === 'number' && rankDelta !== 0) {
      const tip = refDate ? ` vs ${escapeHtml(refDate)}` : '';
      if (rankDelta > 0) {
        deltaHtml = `<span class="rank-delta rank-up" title="Climbed ${rankDelta} spot(s)${tip}">▲${rankDelta}</span>`;
      } else {
        deltaHtml = `<span class="rank-delta rank-down" title="Dropped ${Math.abs(rankDelta)} spot(s)${tip}">▼${Math.abs(rankDelta)}</span>`;
      }
    }
    return `<span class="rank-wrap"><span class="rank-num${topClass}">#${rank}</span>${deltaHtml}</span>`;
  }

  function formatDeltaHtml(delta, refDate) {
    if (delta === null || delta === undefined) {
      return '<span class="delta-badge delta-flat">—</span>';
    }
    const titleAttr =
      refDate === 'intraday'
        ? 'Change since first sync today'
        : refDate
          ? `Change vs ${escapeHtml(refDate)}`
          : '';
    if (delta > 0) {
      return `<span class="delta-badge delta-up" title="${titleAttr}">+${delta}</span>`;
    }
    if (delta < 0) {
      return `<span class="delta-badge delta-down" title="${titleAttr}">${delta}</span>`;
    }
    return `<span class="delta-badge delta-flat" title="${titleAttr}">0</span>`;
  }

  function formatRatingHtml(rating) {
    if (rating === null || rating === undefined) {
      return '<span class="rating-empty">—</span>';
    }
    return `<span class="rating-val">${rating}</span>`;
  }

  function formatInt(n) {
    return typeof n === 'number' && Number.isFinite(n) ? n.toLocaleString('en-US') : '—';
  }

  function formatMatchesHtml(p) {
    if (p.totalMatches === null || p.totalMatches === undefined) {
      return '<span class="rating-empty" title="Run sync to load total matches played">—</span>';
    }
    const parts = [
      `Rapid: ${formatInt(p.rapidMatches)}`,
      `Blitz: ${formatInt(p.blitzMatches)}`,
      `Bullet: ${formatInt(p.bulletMatches)}`,
    ];
    if (typeof p.matchesDelta === 'number' && p.matchesDelta > 0) {
      const tipRef =
        p.deltaRefDate === 'intraday'
          ? 'since first sync today'
          : p.deltaRefDate
            ? `vs ${p.deltaRefDate}`
            : 'new';
      parts.push(`+${formatInt(p.matchesDelta)} (${tipRef})`);
    }
    const titleAttr = escapeHtml(parts.join(' · '));
    const deltaHtml =
      typeof p.matchesDelta === 'number' && p.matchesDelta > 0
        ? `<span class="match-delta-pill">+${p.matchesDelta}</span>`
        : '';
    return `<span class="matches-cell" title="${titleAttr}"><span class="matches-val">${escapeHtml(formatInt(p.totalMatches))}</span>${deltaHtml}</span>`;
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

  function parseInputTokens(raw) {
    const tokens = String(raw || '')
      .split(/[\s,;]+/)
      .map((t) => {
        let s = t.trim();
        const m = s.match(/chess\.com\/(?:member|players)\/([^/?#]+)/i);
        if (m) s = m[1];
        return s.replace(/^@+/, '').toLowerCase();
      })
      .filter((s) => /^[a-z0-9][a-z0-9_-]{0,48}[a-z0-9]$|^[a-z0-9]{2}$/i.test(s));
    return Array.from(new Set(tokens));
  }

  async function apiFetch(path, options = {}) {
    const headers = new Headers(options.headers || {});
    if (state.adminPasscode) {
      headers.set('X-Admin-Passcode', state.adminPasscode);
    }
    if (options.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.ok === false) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function applyTheme(theme) {
    const resolved = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', resolved);
    localStorage.setItem(STORAGE_THEME_KEY, resolved);
    els.themeToggleBtn.textContent = resolved === 'light' ? '🌙 Dark Sheet' : '☀ Light Sheet';
  }

  function updateAdminUI() {
    const unlocked = Boolean(state.adminPasscode);
    els.adminControls.hidden = !unlocked;
    if (!unlocked) {
      els.bulkPanel.hidden = true;
    }
    els.adminToggleBtn.textContent = unlocked ? '🔓 Lock Admin' : '🔒 Admin Unlock';
    renderTable();
  }

  function openPasscodeModal(pendingFn = null) {
    state.pendingAfterUnlock = pendingFn;
    els.passcodeInput.value = '';
    els.passcodeError.hidden = true;
    els.passcodeModal.hidden = false;
    setTimeout(() => els.passcodeInput.focus(), 30);
  }

  function closePasscodeModal() {
    els.passcodeModal.hidden = true;
    state.pendingAfterUnlock = null;
  }

  function maxPositiveDelta(p) {
    const vals = [p.rapidDelta, p.blitzDelta, p.bulletDelta].filter((d) => typeof d === 'number' && d > 0);
    return vals.length ? Math.max(...vals) : -Infinity;
  }

  function minNegativeDelta(p) {
    const vals = [p.rapidDelta, p.blitzDelta, p.bulletDelta].filter((d) => typeof d === 'number' && d < 0);
    return vals.length ? Math.min(...vals) : Infinity;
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

    if (state.moverFilter === 'gainers') {
      rows = rows.filter((p) => maxPositiveDelta(p) > 0);
      return [...rows].sort((a, b) => maxPositiveDelta(b) - maxPositiveDelta(a));
    }
    if (state.moverFilter === 'losers') {
      rows = rows.filter((p) => minNegativeDelta(p) < 0);
      return [...rows].sort((a, b) => minNegativeDelta(a) - minNegativeDelta(b));
    }

    const key = state.sortKey;
    const dir = state.sortDir === 'asc' ? 1 : -1;

    return [...rows].sort((a, b) => {
      if (key === 'name') {
        const va = (a.displayName || a.username).toLowerCase();
        const vb = (b.displayName || b.username).toLowerCase();
        return va.localeCompare(vb) * dir;
      }
      if (key === 'lastSyncedAt') {
        const ta = a.lastSyncedAt ? new Date(a.lastSyncedAt).getTime() : null;
        const tb = b.lastSyncedAt ? new Date(b.lastSyncedAt).getTime() : null;
        if (ta === null && tb === null) return 0;
        if (ta === null) return 1;
        if (tb === null) return -1;
        return (ta - tb) * dir;
      }

      const va = a[key];
      const vb = b[key];
      const na = va === null || va === undefined ? null : Number(va);
      const nb = vb === null || vb === undefined ? null : Number(vb);
      if (na === null && nb === null) {
        return (a.rapidRank ?? 999999) - (b.rapidRank ?? 999999) || a.username.localeCompare(b.username);
      }
      // Keep unrated / null rows at the bottom regardless of asc/desc direction
      if (na === null) return 1;
      if (nb === null) return -1;
      if (na === nb) {
        return (a.rapidRank ?? 999999) - (b.rapidRank ?? 999999) || a.username.localeCompare(b.username);
      }
      return (na - nb) * dir;
    });
  }

  function updateSortHeaders() {
    const ths = els.ratingTable.querySelectorAll('thead th.sortable');
    ths.forEach((th) => {
      const ind = th.querySelector('.sort-ind');
      if (state.moverFilter === 'all' && th.dataset.sort === state.sortKey) {
        th.classList.add('is-sorted');
        if (ind) ind.textContent = state.sortDir === 'asc' ? '▲' : '▼';
      } else {
        th.classList.remove('is-sorted');
        if (ind) ind.textContent = '';
      }
    });
  }

  function setMoverButton(btn, item, mode) {
    if (!item) {
      btn.textContent = '—';
      btn.disabled = true;
      delete btn.dataset.username;
      btn.classList.remove('mover-up', 'mover-down');
      return;
    }
    btn.disabled = false;
    btn.dataset.username = item.username;
    btn.classList.remove('mover-up', 'mover-down');
    if (mode === 'leader') {
      btn.textContent = `${item.displayName} (${item.rating})`;
    } else if (mode === 'gainer') {
      btn.textContent = `${item.displayName} (+${item.delta})`;
      btn.classList.add('mover-up');
    } else {
      btn.textContent = `${item.displayName} (${item.delta})`;
      btn.classList.add('mover-down');
    }
    btn.title = `Click to view @${item.username} daily history`;
  }

  function renderSummary() {
    const emptyFmt = { ratedCount: 0, leader: null, topGainer: null, topLoser: null };
    const s = state.summary || {
      totalPlayers: 0,
      syncedTodayCount: 0,
      activeDate: null,
      formats: { rapid: emptyFmt, blitz: emptyFmt, bullet: emptyFmt },
    };
    const fmts = s.formats || { rapid: emptyFmt, blitz: emptyFmt, bullet: emptyFmt };

    els.statTotalPlayers.textContent = String(s.totalPlayers);
    els.todayDateLabel.textContent = state.todayDhaka || '—';
    els.statSyncedToday.textContent = `${s.syncedTodayCount} / ${s.totalPlayers}`;
    els.statActiveDate.textContent = state.activeDate || state.todayDhaka || '—';
    els.statRatedCounts.textContent =
      `R ${fmts.rapid.ratedCount} · B ${fmts.blitz.ratedCount} · Bu ${fmts.bullet.ratedCount}`;
    if (els.statTotalMatches) {
      if (s.matchesTrackedCount > 0 && typeof s.totalMatchesSum === 'number') {
        const deltaTxt = s.matchesDeltaSum > 0 ? ` (+${formatInt(s.matchesDeltaSum)})` : '';
        els.statTotalMatches.textContent = `${formatInt(s.totalMatchesSum)}${deltaTxt}`;
        els.statTotalMatches.title =
          `${formatInt(s.matchesTrackedCount)} of ${formatInt(s.totalPlayers)} players synced with match counts (Rapid + Blitz + Bullet)`;
      } else if (s.totalPlayers > 0) {
        els.statTotalMatches.textContent = 'Sync to load';
        els.statTotalMatches.title = 'Click Sync All Now (or wait for nightly auto-sync) to populate total matches';
      } else {
        els.statTotalMatches.textContent = '—';
        els.statTotalMatches.title = '';
      }
    }

    els.rapidRatedHint.textContent = `${fmts.rapid.ratedCount} rated`;
    els.blitzRatedHint.textContent = `${fmts.blitz.ratedCount} rated`;
    els.bulletRatedHint.textContent = `${fmts.bullet.ratedCount} rated`;

    setMoverButton(els.rapidLeaderBtn, fmts.rapid.leader, 'leader');
    setMoverButton(els.rapidGainerBtn, fmts.rapid.topGainer, 'gainer');
    setMoverButton(els.rapidLoserBtn, fmts.rapid.topLoser, 'loser');

    setMoverButton(els.blitzLeaderBtn, fmts.blitz.leader, 'leader');
    setMoverButton(els.blitzGainerBtn, fmts.blitz.topGainer, 'gainer');
    setMoverButton(els.blitzLoserBtn, fmts.blitz.topLoser, 'loser');

    setMoverButton(els.bulletLeaderBtn, fmts.bullet.leader, 'leader');
    setMoverButton(els.bulletGainerBtn, fmts.bullet.topGainer, 'gainer');
    setMoverButton(els.bulletLoserBtn, fmts.bullet.topLoser, 'loser');

    if (state.lastSync) {
      const modeLabel = state.lastSync.trigger_type === 'cron' ? 'Auto Cron' : 'Manual';
      const when = formatDhakaTime(state.lastSync.finished_at || state.lastSync.started_at);
      els.lastSyncText.textContent = `Last Sync: ${when} (${modeLabel})`;
      els.lastSyncDot.className =
        state.lastSync.status === 'failed'
          ? 'dot err'
          : state.lastSync.status === 'partial' || state.lastSync.status === 'completed_with_errors'
            ? 'dot warn'
            : 'dot ok';
    } else if (s.totalPlayers > 0) {
      els.lastSyncText.textContent = 'Ready · Auto sync ~1:00 AM BST';
      els.lastSyncDot.className = 'dot ok';
    } else {
      els.lastSyncText.textContent = 'No players tracked yet';
      els.lastSyncDot.className = 'dot';
    }
  }

  function buildRowHtml(p, idx, unlocked) {
    const avatarHref = safeHttpUrl(p.avatarUrl);
    const profileHref = `https://www.chess.com/member/${encodeURIComponent(p.username)}`;
    const initials = escapeHtml(getInitials(p.displayName, p.username));
    const avatarHtml = avatarHref
      ? `<img class="avatar-img" src="${escapeHtml(avatarHref)}" alt="${escapeHtml(p.displayName)}" loading="lazy" decoding="async" onerror="this.style.display='none';this.nextElementSibling.style.display='grid';" /><span class="avatar-fallback" style="display:none;">${initials}</span>`
      : `<span class="avatar-fallback">${initials}</span>`;

    const titleBadge = p.title ? `<span class="title-badge">${escapeHtml(p.title)}</span>` : '';
    const countryTag = p.countryCode ? `<span>· ${escapeHtml(p.countryCode)}</span>` : '';
    const syncDot = p.syncedToday ? 'ok' : 'warn';

    const adminRowBtns = unlocked
      ? `
        <button type="button" class="btn btn-ghost btn-sm row-sync-btn" data-username="${escapeHtml(p.username)}" title="Sync this player now">↻</button>
        <button type="button" class="btn btn-danger-ghost btn-sm row-del-btn" data-username="${escapeHtml(p.username)}" title="Remove player">✕</button>
      `
      : '';

    return `
      <tr class="player-row" data-username="${escapeHtml(p.username)}">
        <td class="col-idx">${idx + 1}</td>
        <td>
          <div class="player-cell">
            ${avatarHtml}
            <div class="player-meta">
              <div class="player-name-line">
                ${titleBadge}
                <span class="player-name" title="${escapeHtml(p.displayName)}">${escapeHtml(p.displayName)}</span>
              </div>
              <div class="player-sub">
                <a class="profile-ext" href="${escapeHtml(profileHref)}" target="_blank" rel="noopener noreferrer" title="Open on Chess.com">@${escapeHtml(p.username)} ↗</a>
                ${countryTag}
              </div>
            </div>
          </div>
        </td>
        <td class="col-rank">${formatRankHtml(p.rapidRank, p.rapidRankDelta, p.deltaRefDate)}</td>
        <td class="col-num">${formatRatingHtml(p.rapidRating)}</td>
        <td class="col-delta">${formatDeltaHtml(p.rapidDelta, p.deltaRefDate)}</td>
        <td class="col-rank">${formatRankHtml(p.blitzRank, p.blitzRankDelta, p.deltaRefDate)}</td>
        <td class="col-num">${formatRatingHtml(p.blitzRating)}</td>
        <td class="col-delta">${formatDeltaHtml(p.blitzDelta, p.deltaRefDate)}</td>
        <td class="col-rank">${formatRankHtml(p.bulletRank, p.bulletRankDelta, p.deltaRefDate)}</td>
        <td class="col-num">${formatRatingHtml(p.bulletRating)}</td>
        <td class="col-delta">${formatDeltaHtml(p.bulletDelta, p.deltaRefDate)}</td>
        <td class="col-matches">${formatMatchesHtml(p)}</td>
        <td class="col-sync">
          <span style="display:inline-flex;align-items:center;gap:6px;">
            <span class="dot ${syncDot}" title="${p.syncedToday ? 'Synced today' : 'Pending today sync'}"></span>
            <span>${escapeHtml(formatDhakaTime(p.lastSyncedAt))}</span>
          </span>
        </td>
        <td class="col-actions">
          <div class="row-actions">
            <button type="button" class="btn btn-ghost btn-sm row-hist-btn" data-username="${escapeHtml(p.username)}" title="View daily history">📊</button>
            ${adminRowBtns}
          </div>
        </td>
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
    const unlocked = Boolean(state.adminPasscode);

    if (state.players.length === 0) {
      els.ratingTableBody.innerHTML =
        '<tr><td colspan="14" class="empty-cell">No Chess.com players added yet. Unlock Admin to add players.</td></tr>';
      els.rowCountFooter.textContent = '0 rows';
      return;
    }

    if (rows.length === 0) {
      els.ratingTableBody.innerHTML =
        '<tr><td colspan="14" class="empty-cell">No players match your current filter.</td></tr>';
      els.rowCountFooter.textContent = `0 of ${state.players.length} rows`;
      return;
    }

    els.rowCountFooter.textContent =
      rows.length === state.players.length
        ? `${rows.length} player${rows.length === 1 ? '' : 's'}`
        : `${rows.length} of ${state.players.length} players`;

    const firstSlice = rows.slice(0, FIRST_PAINT_ROWS);
    els.ratingTableBody.innerHTML = firstSlice.map((p, i) => buildRowHtml(p, i, unlocked)).join('');

    if (rows.length > FIRST_PAINT_ROWS) {
      let cursor = FIRST_PAINT_ROWS;
      const appendNextChunk = () => {
        const end = Math.min(cursor + CHUNK_ROWS, rows.length);
        let html = '';
        for (let i = cursor; i < end; i += 1) {
          html += buildRowHtml(rows[i], i, unlocked);
        }
        els.ratingTableBody.insertAdjacentHTML('beforeend', html);
        cursor = end;
        if (cursor < rows.length) {
          renderRafId = requestAnimationFrame(appendNextChunk);
        } else {
          renderRafId = null;
        }
      };
      renderRafId = requestAnimationFrame(appendNextChunk);
    }
  }

  function applyPayload(data) {
    state.players = data.players || [];
    state.todayDhaka = data.todayDhaka || null;
    state.activeDate = data.activeDate || null;
    state.lastSync = data.lastSync || null;
    state.summary = data.summary || null;
    renderSummary();
    renderTable();
  }

  function hydrateFromCache() {
    try {
      const raw = localStorage.getItem(STORAGE_CACHE_KEY);
      if (!raw) return false;
      const cached = JSON.parse(raw);
      if (cached && Array.isArray(cached.players) && cached.players.length > 0) {
        applyPayload(cached);
        els.lastSyncText.textContent = 'Refreshing latest…';
        return true;
      }
    } catch (_) {
      return false;
    }
    return false;
  }

  async function loadPlayers({ silent = false, fresh = false } = {}) {
    if (!silent) {
      els.refreshViewBtn.disabled = true;
    }
    try {
      const qs = fresh ? '?fresh=1' : '';
      const data = await apiFetch(`/api/chess-players${qs}`);
      applyPayload(data);
      try {
        localStorage.setItem(STORAGE_CACHE_KEY, JSON.stringify(data));
      } catch (_) {
        // Ignore storage quota errors
      }
    } catch (err) {
      showStatus(`Failed to load players: ${err.message}`, 'error');
      if (state.players.length === 0) {
        els.ratingTableBody.innerHTML =
          `<tr><td colspan="14" class="empty-cell">Error loading data: ${escapeHtml(err.message)}</td></tr>`;
      }
    } finally {
      els.refreshViewBtn.disabled = false;
    }
  }

  async function addUsernamesInBatches(usernames) {
    if (!usernames.length) {
      showStatus('Please enter at least one valid Chess.com username or profile URL.', 'error');
      return;
    }
    if (!state.adminPasscode) {
      openPasscodeModal(() => addUsernamesInBatches(usernames));
      return;
    }

    state.busy = true;
    els.quickAddBtn.disabled = true;
    els.bulkSubmitBtn.disabled = true;

    const CHUNK = 15;
    const countryFilter = els.bdOnlyCheckbox && els.bdOnlyCheckbox.checked ? 'BD' : null;
    let totalAdded = 0;
    let totalUpdated = 0;
    let totalSkippedCountry = 0;
    let totalFailed = 0;
    const failedNotes = [];

    try {
      for (let i = 0; i < usernames.length; i += CHUNK) {
        const slice = usernames.slice(i, i + CHUNK);
        showStatus(`Fetching & saving players ${i + 1}–${Math.min(i + CHUNK, usernames.length)} of ${usernames.length}…`);
        const res = await apiFetch('/api/chess-players', {
          method: 'POST',
          body: JSON.stringify({ action: 'add', usernames: slice, countryFilter }),
        });
        totalAdded += res.addedCount || 0;
        totalUpdated += res.updatedCount || 0;
        totalSkippedCountry += res.skippedCountryCount || 0;
        totalFailed += res.failedCount || 0;
        for (const r of res.results || []) {
          if (r.status === 'failed') {
            failedNotes.push(`${r.username}: ${r.error}`);
          }
        }
      }

      els.quickAddInput.value = '';
      els.bulkTextarea.value = '';
      els.bulkCountHint.textContent = '0 usernames detected';
      els.bulkPanel.hidden = true;

      const summaryMsg =
        `Added ${totalAdded}, updated ${totalUpdated}` +
        (totalSkippedCountry ? `, skipped ${totalSkippedCountry} non-BD` : '') +
        (totalFailed ? `, failed ${totalFailed} (${failedNotes.slice(0, 3).join('; ')})` : '') +
        '.';
      showStatus(summaryMsg, totalFailed && !totalAdded && !totalUpdated ? 'error' : 'success');
      await loadPlayers({ silent: true, fresh: true });
    } catch (err) {
      if (err.status === 401) {
        localStorage.removeItem(STORAGE_PASSCODE_KEY);
        state.adminPasscode = '';
        updateAdminUI();
        openPasscodeModal(() => addUsernamesInBatches(usernames));
      } else {
        showStatus(`Add failed: ${err.message}`, 'error');
      }
    } finally {
      state.busy = false;
      els.quickAddBtn.disabled = false;
      els.bulkSubmitBtn.disabled = false;
    }
  }

  async function syncPlayers(targetUsernames = null) {
    if (!state.adminPasscode) {
      openPasscodeModal(() => syncPlayers(targetUsernames));
      return;
    }

    const list = targetUsernames || state.players.map((p) => p.username);
    if (!list.length) {
      showStatus('No players to sync yet.', 'error');
      return;
    }

    state.busy = true;
    els.syncAllBtn.disabled = true;

    const BATCH = 25;
    let totalSynced = 0;
    let totalFailed = 0;

    try {
      for (let i = 0; i < list.length; i += BATCH) {
        const chunk = list.slice(i, i + BATCH);
        const end = Math.min(i + BATCH, list.length);
        showStatus(`Syncing ratings & rankings (${i + 1}–${end} of ${list.length})…`);
        const isLast = end === list.length;
        const res = await apiFetch('/api/chess-sync', {
          method: 'POST',
          body: JSON.stringify({
            usernames: chunk,
            recordRun: targetUsernames ? true : isLast,
          }),
        });
        totalSynced += res.synced || 0;
        totalFailed += res.failed || 0;
      }

      showStatus(
        `Sync complete: ${totalSynced} updated${totalFailed ? `, ${totalFailed} failed` : ''}. Rankings refreshed.`,
        totalFailed && !totalSynced ? 'error' : 'success'
      );
      await loadPlayers({ silent: true, fresh: true });
    } catch (err) {
      if (err.status === 401) {
        localStorage.removeItem(STORAGE_PASSCODE_KEY);
        state.adminPasscode = '';
        updateAdminUI();
        openPasscodeModal(() => syncPlayers(targetUsernames));
      } else {
        showStatus(`Sync failed: ${err.message}`, 'error');
      }
    } finally {
      state.busy = false;
      els.syncAllBtn.disabled = false;
    }
  }

  async function deleteOnePlayer(username) {
    if (!state.adminPasscode) {
      openPasscodeModal(() => deleteOnePlayer(username));
      return;
    }
    if (!window.confirm(`Remove @${username} and all their stored rating history?`)) {
      return;
    }
    try {
      await apiFetch('/api/chess-players', {
        method: 'POST',
        body: JSON.stringify({ action: 'delete', username }),
      });
      showStatus(`Removed @${username}. Rankings updated.`, 'success');
      await loadPlayers({ silent: true, fresh: true });
    } catch (err) {
      showStatus(`Delete failed: ${err.message}`, 'error');
    }
  }

  async function openPlayerHistory(username) {
    els.historyModal.hidden = false;
    els.historyModalTitle.textContent = `@${username}`;
    els.historySubtitle.textContent = 'Loading daily snapshots…';
    els.historyTableBody.innerHTML = '<tr><td colspan="9" class="empty-cell">Loading…</td></tr>';
    els.historyAvatar.hidden = true;
    els.historyAvatarFallback.hidden = false;
    els.historyAvatarFallback.textContent = getInitials(username, username);
    state.activeHistory = null;

    const currentRow = state.players.find((x) => x.username === username);

    try {
      const data = await apiFetch(`/api/chess-players?username=${encodeURIComponent(username)}`);
      state.activeHistory = data;
      const p = data.player;
      const history = data.history || [];

      const rankSummary = currentRow
        ? ` · Ranks: R ${currentRow.rapidRank ? '#' + currentRow.rapidRank : '—'} · B ${currentRow.blitzRank ? '#' + currentRow.blitzRank : '—'} · Bu ${currentRow.bulletRank ? '#' + currentRow.bulletRank : '—'}`
        : '';
      const matchesSummary =
        typeof p.totalMatches === 'number' ? ` · ${formatInt(p.totalMatches)} matches` : '';

      els.historyModalTitle.textContent = p.displayName || p.username;
      els.historySubtitle.textContent = `@${p.username} · ${history.length} daily snapshot${history.length === 1 ? '' : 's'}${rankSummary}${matchesSummary}`;

      const avatarHref = safeHttpUrl(p.avatarUrl);
      if (avatarHref) {
        els.historyAvatar.src = avatarHref;
        els.historyAvatar.hidden = false;
        els.historyAvatarFallback.hidden = true;
      } else {
        els.historyAvatarFallback.textContent = getInitials(p.displayName, p.username);
      }

      if (!history.length) {
        els.historyTableBody.innerHTML = '<tr><td colspan="9" class="empty-cell">No snapshots recorded yet.</td></tr>';
        return;
      }

      els.historyTableBody.innerHTML = history
        .map((row) => {
          const histMatchCell =
            typeof row.totalMatches === 'number'
              ? `<span class="matches-cell"><span class="matches-val">${escapeHtml(formatInt(row.totalMatches))}</span>${typeof row.matchesDelta === 'number' && row.matchesDelta > 0 ? `<span class="match-delta-pill">+${row.matchesDelta}</span>` : ''}</span>`
              : '<span class="rating-empty">—</span>';
          return `
          <tr>
            <td><strong>${escapeHtml(row.snapshotDate)}</strong></td>
            <td class="col-num">${formatRatingHtml(row.rapidRating)}</td>
            <td class="col-delta">${formatDeltaHtml(row.rapidDelta, '')}</td>
            <td class="col-num">${formatRatingHtml(row.blitzRating)}</td>
            <td class="col-delta">${formatDeltaHtml(row.blitzDelta, '')}</td>
            <td class="col-num">${formatRatingHtml(row.bulletRating)}</td>
            <td class="col-delta">${formatDeltaHtml(row.bulletDelta, '')}</td>
            <td class="col-matches">${histMatchCell}</td>
            <td class="col-sync">${escapeHtml(formatDhakaTime(row.syncedAt))}</td>
          </tr>
        `;
        })
        .join('');
    } catch (err) {
      els.historySubtitle.textContent = err.message;
      els.historyTableBody.innerHTML =
        `<tr><td colspan="9" class="empty-cell">${escapeHtml(err.message)}</td></tr>`;
    }
  }

  function downloadCsv(filename, headers, rows) {
    const csvCell = (val) => {
      const str = String(val ?? '');
      if (/[",\n\r]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };
    const lines = [
      headers.map(csvCell).join(','),
      ...rows.map((r) => r.map(csvCell).join(',')),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function exportMainCsv() {
    const rows = getFilteredAndSortedPlayers();
    const headers = [
      '#',
      'Name',
      'Username',
      'Rapid Rank',
      'Rapid Rank Change',
      'Rapid',
      'Rapid Daily Delta',
      'Blitz Rank',
      'Blitz Rank Change',
      'Blitz',
      'Blitz Daily Delta',
      'Bullet Rank',
      'Bullet Rank Change',
      'Bullet',
      'Bullet Daily Delta',
      'Total Matches',
      'Rapid Matches',
      'Blitz Matches',
      'Bullet Matches',
      'Matches Delta',
      'Latest Snapshot Date',
      'Delta Reference Date',
      'Last Synced (Dhaka)',
    ];
    const dataRows = rows.map((p, i) => [
      i + 1,
      p.displayName,
      p.username,
      p.rapidRank ?? '',
      p.rapidRankDelta ?? '',
      p.rapidRating ?? '',
      p.rapidDelta ?? '',
      p.blitzRank ?? '',
      p.blitzRankDelta ?? '',
      p.blitzRating ?? '',
      p.blitzDelta ?? '',
      p.bulletRank ?? '',
      p.bulletRankDelta ?? '',
      p.bulletRating ?? '',
      p.bulletDelta ?? '',
      p.totalMatches ?? '',
      p.rapidMatches ?? '',
      p.blitzMatches ?? '',
      p.bulletMatches ?? '',
      p.matchesDelta ?? '',
      p.latestSnapshotDate ?? '',
      p.deltaRefDate ?? '',
      formatDhakaTime(p.lastSyncedAt),
    ]);
    downloadCsv(`chess-ratings-${state.todayDhaka || 'export'}.csv`, headers, dataRows);
  }

  function exportHistoryCsv() {
    if (!state.activeHistory) return;
    const { player, history } = state.activeHistory;
    const headers = ['Date (Dhaka)', 'Rapid', 'Rapid Delta', 'Blitz', 'Blitz Delta', 'Bullet', 'Bullet Delta', 'Total Matches', 'Matches Delta', 'Synced At'];
    const rows = (history || []).map((h) => [
      h.snapshotDate,
      h.rapidRating ?? '',
      h.rapidDelta ?? '',
      h.blitzRating ?? '',
      h.blitzDelta ?? '',
      h.bulletRating ?? '',
      h.bulletDelta ?? '',
      h.totalMatches ?? '',
      h.matchesDelta ?? '',
      formatDhakaTime(h.syncedAt),
    ]);
    downloadCsv(`chess-history-${player.username}.csv`, headers, rows);
  }

  function setMoverFilter(filter) {
    state.moverFilter = filter;
    document.querySelectorAll('.pill-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.filter === filter);
    });
    renderTable();
  }

  // Event Listeners
  els.themeToggleBtn.addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme');
    applyTheme(cur === 'light' ? 'dark' : 'light');
  });

  els.adminToggleBtn.addEventListener('click', () => {
    if (state.adminPasscode) {
      localStorage.removeItem(STORAGE_PASSCODE_KEY);
      state.adminPasscode = '';
      updateAdminUI();
      showStatus('Admin controls locked.');
    } else {
      openPasscodeModal();
    }
  });

  els.passcodeCloseBtn.addEventListener('click', closePasscodeModal);
  els.passcodeCancelBtn.addEventListener('click', closePasscodeModal);
  els.passcodeModal.addEventListener('click', (e) => {
    if (e.target === els.passcodeModal) closePasscodeModal();
  });

  els.passcodeForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = els.passcodeInput.value.trim();
    if (!code) return;

    els.passcodeSubmitBtn.disabled = true;
    els.passcodeError.hidden = true;

    try {
      await fetch(`${API_BASE}/api/chess-players`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Passcode': code,
        },
        body: JSON.stringify({ action: 'verify' }),
      }).then(async (res) => {
        const d = await res.json().catch(() => ({}));
        if (!res.ok || !d.ok) throw new Error(d.error || 'Invalid passcode');
      });

      state.adminPasscode = code;
      localStorage.setItem(STORAGE_PASSCODE_KEY, code);
      const pending = state.pendingAfterUnlock;
      closePasscodeModal();
      updateAdminUI();
      showStatus('Admin unlocked.', 'success');
      if (typeof pending === 'function') pending();
    } catch (err) {
      els.passcodeError.textContent = err.message;
      els.passcodeError.hidden = false;
    } finally {
      els.passcodeSubmitBtn.disabled = false;
    }
  });

  els.searchInput.addEventListener('input', (e) => {
    state.search = e.target.value;
    renderTable();
  });

  document.querySelectorAll('.pill-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      setMoverFilter(btn.dataset.filter || 'all');
    });
  });

  document.querySelectorAll('.format-sort-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.moverFilter = 'all';
      document.querySelectorAll('.pill-btn').forEach((p) => {
        p.classList.toggle('is-active', p.dataset.filter === 'all');
      });
      state.sortKey = btn.dataset.sort || 'rapidRank';
      state.sortDir = 'asc';
      renderTable();
    });
  });

  els.formatsGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('.mover-link');
    if (btn && btn.dataset.username) {
      openPlayerHistory(btn.dataset.username);
    }
  });

  els.refreshViewBtn.addEventListener('click', () => loadPlayers({ fresh: true }));
  els.exportCsvBtn.addEventListener('click', exportMainCsv);
  els.statusBannerClose.addEventListener('click', hideStatus);

  els.quickAddForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (state.busy) return;
    const usernames = parseInputTokens(els.quickAddInput.value);
    addUsernamesInBatches(usernames);
  });

  els.bulkToggleBtn.addEventListener('click', () => {
    els.bulkPanel.hidden = !els.bulkPanel.hidden;
    if (!els.bulkPanel.hidden) els.bulkTextarea.focus();
  });

  els.bulkCloseBtn.addEventListener('click', () => {
    els.bulkPanel.hidden = true;
  });

  els.bulkTextarea.addEventListener('input', () => {
    const count = parseInputTokens(els.bulkTextarea.value).length;
    els.bulkCountHint.textContent = `${count} username${count === 1 ? '' : 's'} detected`;
  });

  els.bulkSubmitBtn.addEventListener('click', () => {
    if (state.busy) return;
    const usernames = parseInputTokens(els.bulkTextarea.value);
    addUsernamesInBatches(usernames);
  });

  els.syncAllBtn.addEventListener('click', () => {
    if (state.busy) return;
    syncPlayers(null);
  });

  els.ratingTable.querySelectorAll('thead th.sortable').forEach((th) => {
    th.addEventListener('click', () => {
      const key = th.dataset.sort;
      if (state.moverFilter !== 'all') {
        setMoverFilter('all');
      }
      if (state.sortKey === key) {
        state.sortDir = state.sortDir === 'desc' ? 'asc' : 'desc';
      } else {
        state.sortKey = key;
        const ascDefault = key === 'name' || key.endsWith('Rank');
        state.sortDir = ascDefault ? 'asc' : 'desc';
      }
      renderTable();
    });
  });

  els.ratingTableBody.addEventListener('click', (e) => {
    if (e.target.closest('a')) return;

    const syncBtn = e.target.closest('.row-sync-btn');
    if (syncBtn) {
      e.stopPropagation();
      if (!state.busy) syncPlayers([syncBtn.dataset.username]);
      return;
    }

    const delBtn = e.target.closest('.row-del-btn');
    if (delBtn) {
      e.stopPropagation();
      if (!state.busy) deleteOnePlayer(delBtn.dataset.username);
      return;
    }

    const histBtn = e.target.closest('.row-hist-btn');
    if (histBtn) {
      e.stopPropagation();
      openPlayerHistory(histBtn.dataset.username);
      return;
    }

    const row = e.target.closest('tr.player-row');
    if (row && row.dataset.username) {
      openPlayerHistory(row.dataset.username);
    }
  });

  els.historyCloseBtn.addEventListener('click', () => {
    els.historyModal.hidden = true;
  });
  els.historyModal.addEventListener('click', (e) => {
    if (e.target === els.historyModal) els.historyModal.hidden = true;
  });
  els.historyCsvBtn.addEventListener('click', exportHistoryCsv);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!els.passcodeModal.hidden) closePasscodeModal();
      if (!els.historyModal.hidden) els.historyModal.hidden = true;
    }
  });

  // Boot
  applyTheme(localStorage.getItem(STORAGE_THEME_KEY) || 'dark');
  updateAdminUI();
  hydrateFromCache();
  loadPlayers();
})();
