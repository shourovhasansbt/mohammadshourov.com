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

  const state = {
    players: [],
    todayDhaka: null,
    lastSync: null,
    summary: null,
    search: '',
    sortKey: 'rapidRating',
    sortDir: 'desc',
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
    statTopRapid: document.getElementById('statTopRapid'),
    statTopGainer: document.getElementById('statTopGainer'),
    searchInput: document.getElementById('searchInput'),
    refreshViewBtn: document.getElementById('refreshViewBtn'),
    exportCsvBtn: document.getElementById('exportCsvBtn'),
    adminControls: document.getElementById('adminControls'),
    quickAddForm: document.getElementById('quickAddForm'),
    quickAddInput: document.getElementById('quickAddInput'),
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
      return `<span class="delta-badge delta-up" title="${titleAttr}">▲ +${delta}</span>`;
    }
    if (delta < 0) {
      return `<span class="delta-badge delta-down" title="${titleAttr}">▼ ${delta}</span>`;
    }
    return `<span class="delta-badge delta-flat" title="${titleAttr}">0</span>`;
  }

  function formatRatingHtml(rating) {
    if (rating === null || rating === undefined) {
      return '<span class="rating-empty">—</span>';
    }
    return `<span class="rating-val">${rating}</span>`;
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

    const key = state.sortKey;
    const dir = state.sortDir === 'asc' ? 1 : -1;

    return [...rows].sort((a, b) => {
      if (key === 'name') {
        const va = (a.displayName || a.username).toLowerCase();
        const vb = (b.displayName || b.username).toLowerCase();
        return va.localeCompare(vb) * dir;
      }
      if (key === 'lastSyncedAt') {
        const ta = a.lastSyncedAt ? new Date(a.lastSyncedAt).getTime() : -1;
        const tb = b.lastSyncedAt ? new Date(b.lastSyncedAt).getTime() : -1;
        return (ta - tb) * dir;
      }
      const va = a[key];
      const vb = b[key];
      const na = va === null || va === undefined ? -Infinity : Number(va);
      const nb = vb === null || vb === undefined ? -Infinity : Number(vb);
      if (na === nb) {
        return a.username.localeCompare(b.username);
      }
      return (na - nb) * dir;
    });
  }

  function updateSortHeaders() {
    const ths = els.ratingTable.querySelectorAll('thead th.sortable');
    ths.forEach((th) => {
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

  function renderSummary() {
    const s = state.summary || { totalPlayers: 0, syncedTodayCount: 0, topRapid: null, topGainer: null };
    els.statTotalPlayers.textContent = String(s.totalPlayers);
    els.todayDateLabel.textContent = state.todayDhaka || '—';
    els.statSyncedToday.textContent = `${s.syncedTodayCount} / ${s.totalPlayers}`;
    els.statTopRapid.textContent = s.topRapid
      ? `${s.topRapid.displayName} (${s.topRapid.rapidRating})`
      : '—';
    els.statTopGainer.textContent = s.topGainer
      ? `${s.topGainer.displayName} (+${s.topGainer.delta})`
      : '—';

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

  function renderTable() {
    updateSortHeaders();
    const rows = getFilteredAndSortedPlayers();
    const unlocked = Boolean(state.adminPasscode);

    if (state.players.length === 0) {
      els.ratingTableBody.innerHTML =
        '<tr><td colspan="10" class="empty-cell">No Chess.com players added yet. Unlock Admin to add players.</td></tr>';
      els.rowCountFooter.textContent = '0 rows';
      return;
    }

    if (rows.length === 0) {
      els.ratingTableBody.innerHTML =
        '<tr><td colspan="10" class="empty-cell">No players match your search filter.</td></tr>';
      els.rowCountFooter.textContent = `0 of ${state.players.length} rows`;
      return;
    }

    els.ratingTableBody.innerHTML = rows
      .map((p, idx) => {
        const avatarHref = safeHttpUrl(p.avatarUrl);
        const profileHref = safeHttpUrl(p.profileUrl) || `https://www.chess.com/member/${encodeURIComponent(p.username)}`;
        const initials = escapeHtml(getInitials(p.displayName, p.username));
        const avatarHtml = avatarHref
          ? `<img class="avatar-img" src="${escapeHtml(avatarHref)}" alt="${escapeHtml(p.displayName)}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='grid';" /><span class="avatar-fallback" style="display:none;">${initials}</span>`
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
            <td class="col-num">${formatRatingHtml(p.rapidRating)}</td>
            <td class="col-delta">${formatDeltaHtml(p.rapidDelta, p.deltaRefDate)}</td>
            <td class="col-num">${formatRatingHtml(p.blitzRating)}</td>
            <td class="col-delta">${formatDeltaHtml(p.blitzDelta, p.deltaRefDate)}</td>
            <td class="col-num">${formatRatingHtml(p.bulletRating)}</td>
            <td class="col-delta">${formatDeltaHtml(p.bulletDelta, p.deltaRefDate)}</td>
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
      })
      .join('');

    els.rowCountFooter.textContent =
      rows.length === state.players.length
        ? `${rows.length} player${rows.length === 1 ? '' : 's'}`
        : `${rows.length} of ${state.players.length} players`;
  }

  async function loadPlayers({ silent = false } = {}) {
    if (!silent) {
      els.refreshViewBtn.disabled = true;
    }
    try {
      const data = await apiFetch('/api/chess-players');
      state.players = data.players || [];
      state.todayDhaka = data.todayDhaka || null;
      state.lastSync = data.lastSync || null;
      state.summary = data.summary || null;
      renderSummary();
      renderTable();
    } catch (err) {
      showStatus(`Failed to load players: ${err.message}`, 'error');
      els.ratingTableBody.innerHTML =
        `<tr><td colspan="10" class="empty-cell">Error loading data: ${escapeHtml(err.message)}</td></tr>`;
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
    let totalAdded = 0;
    let totalUpdated = 0;
    let totalFailed = 0;
    const failedNotes = [];

    try {
      for (let i = 0; i < usernames.length; i += CHUNK) {
        const slice = usernames.slice(i, i + CHUNK);
        showStatus(`Fetching & saving players ${i + 1}–${Math.min(i + CHUNK, usernames.length)} of ${usernames.length}…`);
        const res = await apiFetch('/api/chess-players', {
          method: 'POST',
          body: JSON.stringify({ action: 'add', usernames: slice }),
        });
        totalAdded += res.addedCount || 0;
        totalUpdated += res.updatedCount || 0;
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

      const summaryMsg = `Added ${totalAdded}, updated ${totalUpdated}${totalFailed ? `, failed ${totalFailed} (${failedNotes.slice(0, 3).join('; ')})` : ''}.`;
      showStatus(summaryMsg, totalFailed && !totalAdded && !totalUpdated ? 'error' : 'success');
      await loadPlayers({ silent: true });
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
        showStatus(`Syncing ratings from Chess.com (${i + 1}–${end} of ${list.length})…`);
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
        `Sync complete: ${totalSynced} updated${totalFailed ? `, ${totalFailed} failed` : ''}.`,
        totalFailed && !totalSynced ? 'error' : 'success'
      );
      await loadPlayers({ silent: true });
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
      showStatus(`Removed @${username}.`, 'success');
      await loadPlayers({ silent: true });
    } catch (err) {
      showStatus(`Delete failed: ${err.message}`, 'error');
    }
  }

  async function openPlayerHistory(username) {
    els.historyModal.hidden = false;
    els.historyModalTitle.textContent = `@${username}`;
    els.historySubtitle.textContent = 'Loading daily snapshots…';
    els.historyTableBody.innerHTML = '<tr><td colspan="8" class="empty-cell">Loading…</td></tr>';
    els.historyAvatar.hidden = true;
    els.historyAvatarFallback.hidden = false;
    els.historyAvatarFallback.textContent = getInitials(username, username);
    state.activeHistory = null;

    try {
      const data = await apiFetch(`/api/chess-players?username=${encodeURIComponent(username)}`);
      state.activeHistory = data;
      const p = data.player;
      const history = data.history || [];

      els.historyModalTitle.textContent = p.displayName || p.username;
      els.historySubtitle.textContent = `@${p.username} · ${history.length} daily snapshot${history.length === 1 ? '' : 's'} stored`;

      const avatarHref = safeHttpUrl(p.avatarUrl);
      if (avatarHref) {
        els.historyAvatar.src = avatarHref;
        els.historyAvatar.hidden = false;
        els.historyAvatarFallback.hidden = true;
      } else {
        els.historyAvatarFallback.textContent = getInitials(p.displayName, p.username);
      }

      if (!history.length) {
        els.historyTableBody.innerHTML = '<tr><td colspan="8" class="empty-cell">No snapshots recorded yet.</td></tr>';
        return;
      }

      els.historyTableBody.innerHTML = history
        .map((row) => `
          <tr>
            <td><strong>${escapeHtml(row.snapshotDate)}</strong></td>
            <td class="col-num">${formatRatingHtml(row.rapidRating)}</td>
            <td class="col-delta">${formatDeltaHtml(row.rapidDelta, '')}</td>
            <td class="col-num">${formatRatingHtml(row.blitzRating)}</td>
            <td class="col-delta">${formatDeltaHtml(row.blitzDelta, '')}</td>
            <td class="col-num">${formatRatingHtml(row.bulletRating)}</td>
            <td class="col-delta">${formatDeltaHtml(row.bulletDelta, '')}</td>
            <td class="col-sync">${escapeHtml(formatDhakaTime(row.syncedAt))}</td>
          </tr>
        `)
        .join('');
    } catch (err) {
      els.historySubtitle.textContent = err.message;
      els.historyTableBody.innerHTML =
        `<tr><td colspan="8" class="empty-cell">${escapeHtml(err.message)}</td></tr>`;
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
      'Rapid',
      'Rapid Daily Delta',
      'Blitz',
      'Blitz Daily Delta',
      'Bullet',
      'Bullet Daily Delta',
      'Latest Snapshot Date',
      'Delta Reference Date',
      'Last Synced (Dhaka)',
    ];
    const dataRows = rows.map((p, i) => [
      i + 1,
      p.displayName,
      p.username,
      p.rapidRating ?? '',
      p.rapidDelta ?? '',
      p.blitzRating ?? '',
      p.blitzDelta ?? '',
      p.bulletRating ?? '',
      p.bulletDelta ?? '',
      p.latestSnapshotDate ?? '',
      p.deltaRefDate ?? '',
      formatDhakaTime(p.lastSyncedAt),
    ]);
    downloadCsv(`chess-ratings-${state.todayDhaka || 'export'}.csv`, headers, dataRows);
  }

  function exportHistoryCsv() {
    if (!state.activeHistory) return;
    const { player, history } = state.activeHistory;
    const headers = ['Date (Dhaka)', 'Rapid', 'Rapid Delta', 'Blitz', 'Blitz Delta', 'Bullet', 'Bullet Delta', 'Synced At'];
    const rows = (history || []).map((h) => [
      h.snapshotDate,
      h.rapidRating ?? '',
      h.rapidDelta ?? '',
      h.blitzRating ?? '',
      h.blitzDelta ?? '',
      h.bulletRating ?? '',
      h.bulletDelta ?? '',
      formatDhakaTime(h.syncedAt),
    ]);
    downloadCsv(`chess-history-${player.username}.csv`, headers, rows);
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

  els.refreshViewBtn.addEventListener('click', () => loadPlayers());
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
      if (state.sortKey === key) {
        state.sortDir = state.sortDir === 'desc' ? 'asc' : 'desc';
      } else {
        state.sortKey = key;
        state.sortDir = key === 'name' ? 'asc' : 'desc';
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
  loadPlayers();
})();
