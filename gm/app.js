(() => {
  'use strict';

  const API_BASE =
    window.location.hostname.endsWith('.vercel.app') ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1'
      ? window.location.origin
      : 'https://mohammadshourovcom.vercel.app';

  const STORAGE_THEME_KEY = 'chess_tracker_theme';
  const CACHE_PREFIX = 'chess_gm_cache_v2_';
  const SYNC_BATCH_SIZE = 15;

  const state = {
    players: [],
    summary: null,
    todayDhaka: getLocalDhakaDateString(),
    targetDate: getLocalDhakaDateString(),
    fetchedAt: null,
    search: '',
    sortKey: 'blitzRating',
    sortDir: 'desc',
    busy: false,
    syncRunId: 0,
  };

  const els = {
    statusDot: document.getElementById('statusDot'),
    statusText: document.getElementById('statusText'),
    themeToggleBtn: document.getElementById('themeToggleBtn'),
    gmCountSubtitle: document.getElementById('gmCountSubtitle'),
    gmCountLabel: document.getElementById('gmCountLabel'),
    statOnlineCount: document.getElementById('statOnlineCount'),
    statActiveCount: document.getElementById('statActiveCount'),
    summaryDateLabel: document.getElementById('summaryDateLabel'),
    statTotalMatches: document.getElementById('statTotalMatches'),
    statTotalWld: document.getElementById('statTotalWld'),
    statMostActive: document.getElementById('statMostActive'),
    statMostActiveSub: document.getElementById('statMostActiveSub'),
    statLeaders: document.getElementById('statLeaders'),
    statLeadersSub: document.getElementById('statLeadersSub'),
    dateInput: document.getElementById('dateInput'),
    todayBtn: document.getElementById('todayBtn'),
    yesterdayBtn: document.getElementById('yesterdayBtn'),
    searchInput: document.getElementById('searchInput'),
    addPlayerForm: document.getElementById('addPlayerForm'),
    addUsernameInput: document.getElementById('addUsernameInput'),
    addPlayerBtn: document.getElementById('addPlayerBtn'),
    bulkToggleBtn: document.getElementById('bulkToggleBtn'),
    bulkPanel: document.getElementById('bulkPanel'),
    bulkCloseBtn: document.getElementById('bulkCloseBtn'),
    bulkTextarea: document.getElementById('bulkTextarea'),
    bulkCountHint: document.getElementById('bulkCountHint'),
    bulkSubmitBtn: document.getElementById('bulkSubmitBtn'),
    refreshLiveBtn: document.getElementById('refreshLiveBtn'),
    exportCsvBtn: document.getElementById('exportCsvBtn'),
    syncProgressPanel: document.getElementById('syncProgressPanel'),
    syncProgressText: document.getElementById('syncProgressText'),
    syncProgressFill: document.getElementById('syncProgressFill'),
    alertBanner: document.getElementById('alertBanner'),
    alertBannerText: document.getElementById('alertBannerText'),
    alertBannerClose: document.getElementById('alertBannerClose'),
    gmTable: document.getElementById('gmTable'),
    gmTableBody: document.getElementById('gmTableBody'),
    footerCount: document.getElementById('footerCount'),
    gamesModal: document.getElementById('gamesModal'),
    modalAvatar: document.getElementById('modalAvatar'),
    modalAvatarFallback: document.getElementById('modalAvatarFallback'),
    gamesModalTitle: document.getElementById('gamesModalTitle'),
    modalSubtitle: document.getElementById('modalSubtitle'),
    modalFormatPills: document.getElementById('modalFormatPills'),
    gamesTableBody: document.getElementById('gamesTableBody'),
    gamesCloseBtn: document.getElementById('gamesCloseBtn'),
  };

  function getLocalDhakaDateString(offsetDays = 0) {
    const ms = Date.now() + 6 * 3600 * 1000 + offsetDays * 86400 * 1000;
    return new Date(ms).toISOString().slice(0, 10);
  }

  function safeHttpUrl(url) {
    if (!url || typeof url !== 'string') return '';
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.href;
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

  function getInitials(name, username) {
    const src = (name || username || '?').trim();
    const parts = src.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return src.slice(0, 2).toUpperCase();
  }

  function formatDhakaTime(input) {
    if (!input) return '—';
    const d = typeof input === 'number' ? new Date(input * 1000) : new Date(input);
    if (Number.isNaN(d.getTime())) return '—';
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dhaka',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(d);
  }

  function formatDhakaDateTime(unixSec) {
    if (!unixSec) return '—';
    const d = new Date(unixSec * 1000);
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

  function formatRelativeOnline(lastOnlineSec) {
    if (!lastOnlineSec) {
      return { cls: 'is-offline', dotCls: '', label: 'Unknown', tip: 'No last_online timestamp' };
    }
    const diffSec = Math.max(0, Math.floor(Date.now() / 1000) - lastOnlineSec);
    const diffMin = Math.floor(diffSec / 60);
    const exactTip = `Last active: ${formatDhakaDateTime(lastOnlineSec)} (Dhaka)`;

    if (diffMin <= 15) {
      const txt = diffMin <= 2 ? 'Online now' : `Online · ${diffMin}m`;
      return { cls: 'is-online', dotCls: 'ok', label: txt, tip: exactTip };
    }
    if (diffMin < 60) {
      return { cls: 'is-recent', dotCls: 'warn', label: `${diffMin}m ago`, tip: exactTip };
    }
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) {
      return { cls: 'is-offline', dotCls: '', label: `${diffHours}h ago`, tip: exactTip };
    }
    const diffDays = Math.floor(diffHours / 24);
    return { cls: 'is-offline', dotCls: '', label: `${diffDays}d ago`, tip: exactTip };
  }

  function applyTheme(theme) {
    const resolved = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', resolved);
    localStorage.setItem(STORAGE_THEME_KEY, resolved);
    els.themeToggleBtn.textContent = resolved === 'light' ? '🌙 Dark Sheet' : '☀ Light Sheet';
  }

  function showAlert(msg, tone = 'error') {
    els.alertBannerText.textContent = msg;
    els.alertBanner.classList.remove('is-success', 'is-info');
    if (tone === 'success') els.alertBanner.classList.add('is-success');
    if (tone === 'info') els.alertBanner.classList.add('is-info');
    els.alertBanner.hidden = false;
  }

  function hideAlert() {
    els.alertBanner.hidden = true;
  }

  function formatRatingCellHtml(rating, delta, fmtStats, peakRating, refDate) {
    const peakTip = peakRating ? `Peak: ${peakRating}` : '';
    const deltaTip = refDate ? `Change vs ${refDate}` : '';
    const cellTitle = [peakTip, deltaTip].filter(Boolean).join(' · ');
    const titleAttr = cellTitle ? ` title="${escapeHtml(cellTitle)}"` : '';

    if (rating === null || rating === undefined) {
      if (fmtStats && fmtStats.matches > 0) {
        return `<div class="rating-cell"${titleAttr}><span class="rating-empty">—</span><span class="fmt-wld">${fmtStats.wins}W ${fmtStats.losses}L ${fmtStats.draws}D</span></div>`;
      }
      return `<div class="rating-cell"${titleAttr}><span class="rating-empty">—</span></div>`;
    }

    let deltaHtml = '';
    if (typeof delta === 'number' && delta !== 0) {
      deltaHtml =
        delta > 0
          ? `<span class="delta-mini delta-up">+${delta}</span>`
          : `<span class="delta-mini delta-down">${delta}</span>`;
    }
    const wldHtml =
      fmtStats && fmtStats.matches > 0
        ? `<span class="fmt-wld">${fmtStats.wins}W · ${fmtStats.losses}L${fmtStats.draws ? ` · ${fmtStats.draws}D` : ''}</span>`
        : '';

    return `
      <div class="rating-cell"${titleAttr}>
        <div class="rating-top">
          <span class="rating-val">${rating}</span>
          ${deltaHtml}
        </div>
        ${wldHtml}
      </div>
    `;
  }

  function formatStatPill(val, cls) {
    if (!val) return '<span class="count-zero">0</span>';
    return `<span class="count-pill ${cls}">${val}</span>`;
  }

  function getFilteredAndSortedPlayers() {
    const q = state.search.trim().toLowerCase();
    let list = state.players;
    if (q) {
      list = list.filter(
        (p) =>
          p.username.toLowerCase().includes(q) ||
          (p.displayName && p.displayName.toLowerCase().includes(q)) ||
          (p.countryCode && p.countryCode.toLowerCase().includes(q))
      );
    }

    const key = state.sortKey;
    const dir = state.sortDir === 'asc' ? 1 : -1;

    return [...list].sort((a, b) => {
      if (key === 'name') {
        return (a.displayName || a.username).toLowerCase().localeCompare((b.displayName || b.username).toLowerCase()) * dir;
      }
      const va = a[key];
      const vb = b[key];
      const na = va === null || va === undefined ? null : Number(va);
      const nb = vb === null || vb === undefined ? null : Number(vb);
      if (na === null && nb === null) {
        return (b.blitzRating ?? -1) - (a.blitzRating ?? -1) || (b.rapidRating ?? -1) - (a.rapidRating ?? -1) || a.order - b.order;
      }
      if (na === null) return 1;
      if (nb === null) return -1;
      if (na === nb) {
        return (
          (b.blitzRating ?? -1) - (a.blitzRating ?? -1) ||
          (b.rapidRating ?? -1) - (a.rapidRating ?? -1) ||
          a.order - b.order
        );
      }
      return (na - nb) * dir;
    });
  }

  function recomputeSummary(players) {
    const nowSec = Math.floor(Date.now() / 1000);
    let onlineCount = 0;
    let activePlayersCount = 0;
    let totalMatches = 0;
    let totalWins = 0;
    let totalLosses = 0;
    let totalDraws = 0;
    let mostActive = null;
    let topRapid = null;
    let topBlitz = null;
    let topBullet = null;

    for (const p of players) {
      if (p.lastOnline && nowSec - p.lastOnline <= 15 * 60) onlineCount += 1;
      const tm = Number(p.totalMatches || 0);
      totalMatches += tm;
      totalWins += Number(p.wins || 0);
      totalLosses += Number(p.losses || 0);
      totalDraws += Number(p.draws || 0);
      if (tm > 0) activePlayersCount += 1;
      if (tm > 0 && (!mostActive || tm > mostActive.totalMatches)) {
        mostActive = { username: p.username, displayName: p.displayName, totalMatches: tm, wins: Number(p.wins || 0) };
      }
      if (p.rapidRating !== null && p.rapidRating !== undefined && (!topRapid || p.rapidRating > topRapid.rating)) {
        topRapid = { username: p.username, displayName: p.displayName, rating: p.rapidRating };
      }
      if (p.blitzRating !== null && p.blitzRating !== undefined && (!topBlitz || p.blitzRating > topBlitz.rating)) {
        topBlitz = { username: p.username, displayName: p.displayName, rating: p.blitzRating };
      }
      if (p.bulletRating !== null && p.bulletRating !== undefined && (!topBullet || p.bulletRating > topBullet.rating)) {
        topBullet = { username: p.username, displayName: p.displayName, rating: p.bulletRating };
      }
    }

    return {
      totalPlayers: players.length,
      onlineCount,
      activePlayersCount,
      totalMatches,
      totalWins,
      totalLosses,
      totalDraws,
      mostActive,
      topRapid,
      topBlitz,
      topBullet,
    };
  }

  function updateSortHeaders() {
    els.gmTable.querySelectorAll('thead th.sortable').forEach((th) => {
      const ind = th.querySelector('.sort-ind');
      if (th.dataset.sort === state.sortKey) {
        th.classList.add('is-sorted');
        if (ind) ind.textContent = state.sortDir === 'asc' ? '▲' : '▼';
      } else {
        th.classList.remove('is-sorted');
        if (ind) ind.textContent = '';
      }
    });

    document.querySelectorAll('.sort-pills .pill-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.sortPreset === state.sortKey);
    });
  }

  function renderSummary() {
    const s = state.summary;
    if (!s) return;

    const onlineNow = state.players.filter((p) => {
      if (!p.lastOnline) return false;
      return Math.floor(Date.now() / 1000) - p.lastOnline <= 15 * 60;
    }).length;

    els.gmCountSubtitle.textContent = `${s.totalPlayers} Grandmaster${s.totalPlayers === 1 ? '' : 's'}`;
    els.gmCountLabel.textContent = String(s.totalPlayers);
    els.statOnlineCount.textContent = `${onlineNow} Online Now`;
    els.statActiveCount.textContent =
      s.totalPlayers > 0
        ? `${s.activePlayersCount} of ${s.totalPlayers} played on ${state.targetDate}`
        : 'Add GM usernames above to track live';

    els.summaryDateLabel.textContent = state.targetDate;
    els.statTotalMatches.textContent = `${s.totalMatches} Matches`;
    els.statTotalWld.textContent = `${s.totalWins} Wins · ${s.totalLosses} Losses · ${s.totalDraws} Draws`;

    if (s.mostActive) {
      els.statMostActive.textContent = `${s.mostActive.displayName} (${s.mostActive.totalMatches})`;
      els.statMostActiveSub.textContent = `${s.mostActive.wins} wins on ${state.targetDate}`;
    } else {
      els.statMostActive.textContent = s.totalPlayers > 0 ? 'No matches yet' : '—';
      els.statMostActiveSub.textContent = state.targetDate;
    }

    const rLead = s.topRapid ? `R: ${s.topRapid.displayName.split(' ')[0]} (${s.topRapid.rating})` : 'R: —';
    const bLead = s.topBlitz ? `B: ${s.topBlitz.displayName.split(' ')[0]} (${s.topBlitz.rating})` : 'B: —';
    const buLead = s.topBullet ? `Bu: ${s.topBullet.displayName.split(' ')[0]} (${s.topBullet.rating})` : 'Bu: —';
    els.statLeaders.textContent = s.totalPlayers > 0 ? `${rLead} · ${bLead} · ${buLead}` : '—';
    els.statLeadersSub.textContent = 'Rapid · Blitz · Bullet leaders';

    els.statusDot.className = 'dot ok';
    els.statusText.textContent = state.fetchedAt
      ? `Updated ${formatDhakaTime(state.fetchedAt)} (Dhaka)`
      : 'Ready';
  }

  function renderTable() {
    updateSortHeaders();
    const rows = getFilteredAndSortedPlayers();

    if (state.players.length === 0) {
      els.gmTableBody.innerHTML = `
        <tr>
          <td colspan="13" class="empty-cell">
            <div class="empty-gm-box">
              <div class="empty-gm-crown" aria-hidden="true">♛</div>
              <h2>No Grandmasters Added Yet</h2>
              <p>
                Only Grandmasters you add will load here. Type any Chess.com GM username or URL into
                <strong>+ Add GM</strong> above, or paste a list using <strong>Bulk Paste</strong>.
              </p>
              <div class="empty-gm-actions">
                <button type="button" class="btn btn-gold btn-sm" id="emptyQuickAddFocus">+ Add GM Username</button>
                <button type="button" class="btn btn-outline btn-sm" id="emptyBulkOpen">📋 Bulk Paste List</button>
              </div>
            </div>
          </td>
        </tr>
      `;
      els.footerCount.textContent = `0 Grandmasters · Date: ${state.targetDate}`;
      return;
    }

    if (!rows.length) {
      els.gmTableBody.innerHTML =
        '<tr><td colspan="13" class="empty-cell">No Grandmasters match your search filter.</td></tr>';
      els.footerCount.textContent = `0 of ${state.players.length} Grandmasters`;
      return;
    }

    els.gmTableBody.innerHTML = rows
      .map((p, idx) => {
        const avatarHref = safeHttpUrl(p.avatarUrl);
        const profileHref = `https://www.chess.com/member/${encodeURIComponent(p.username)}`;
        const initials = escapeHtml(getInitials(p.displayName, p.username));
        const avatarHtml = avatarHref
          ? `<img class="avatar-img" src="${escapeHtml(avatarHref)}" alt="${escapeHtml(p.displayName)}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='grid';" /><span class="avatar-fallback" style="display:none;">${initials}</span>`
          : `<span class="avatar-fallback">${initials}</span>`;
        const titleCls = p.title === 'GM' ? 'title-badge is-gm' : 'title-badge';
        const titleBadge = p.title ? `<span class="${titleCls}">${escapeHtml(p.title)}</span>` : '';
        const countryTag = p.countryCode ? `<span>· ${escapeHtml(p.countryCode)}</span>` : '';
        const winPct = p.winRate !== null && p.winRate !== undefined ? `<strong>${p.winRate}%</strong>` : '<span class="count-zero">—</span>';
        const bf = p.byFormat || {};
        const onlineInfo = formatRelativeOnline(p.lastOnline);
        const rankCls = idx === 0 ? 'rank-1' : idx === 1 ? 'rank-2' : idx === 2 ? 'rank-3' : '';

        return `
          <tr class="player-row" data-username="${escapeHtml(p.username)}">
            <td class="col-idx"><span class="rank-num-badge ${rankCls}">${idx + 1}</span></td>
            <td>
              <div class="player-cell">
                ${avatarHtml}
                <div class="player-meta">
                  <div class="player-name-line">
                    ${titleBadge}
                    <span class="player-name" title="${escapeHtml(p.displayName)}">${escapeHtml(p.displayName)}</span>
                  </div>
                  <div class="player-sub">
                    <a class="profile-ext" href="${escapeHtml(profileHref)}" target="_blank" rel="noopener noreferrer">@${escapeHtml(p.username)} ↗</a>
                    ${countryTag}
                  </div>
                </div>
              </div>
            </td>
            <td class="col-online">
              <span class="online-badge ${onlineInfo.cls}" title="${escapeHtml(onlineInfo.tip)}">
                <span class="dot ${onlineInfo.dotCls}"></span>
                <span>${escapeHtml(onlineInfo.label)}</span>
              </span>
            </td>
            <td class="col-num">${formatRatingCellHtml(p.rapidRating, p.rapidDelta, bf.rapid, p.rapidPeak, p.deltaRefDate)}</td>
            <td class="col-num">${formatRatingCellHtml(p.blitzRating, p.blitzDelta, bf.blitz, p.blitzPeak, p.deltaRefDate)}</td>
            <td class="col-num">${formatRatingCellHtml(p.bulletRating, p.bulletDelta, bf.bullet, p.bulletPeak, p.deltaRefDate)}</td>
            <td class="col-num">${formatRatingCellHtml(p.dailyRating, null, bf.daily, null, null)}</td>
            <td class="col-stat">${formatStatPill(p.totalMatches, 'count-matches')}</td>
            <td class="col-stat">${formatStatPill(p.wins, 'count-win')}</td>
            <td class="col-stat">${formatStatPill(p.losses, 'count-loss')}</td>
            <td class="col-stat">${formatStatPill(p.draws, 'count-draw')}</td>
            <td class="col-stat">${winPct}</td>
            <td class="col-actions">
              <div class="row-actions">
                <button type="button" class="btn btn-ghost btn-sm view-games-btn" data-username="${escapeHtml(p.username)}">
                  ${p.totalMatches ? `View (${p.totalMatches})` : 'View'}
                </button>
                <button type="button" class="btn btn-danger-ghost btn-sm row-remove-btn" data-username="${escapeHtml(p.username)}" title="Remove @${escapeHtml(p.username)} from GM list">
                  ✕
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    els.footerCount.textContent =
      rows.length === state.players.length
        ? `${rows.length} Grandmaster${rows.length === 1 ? '' : 's'} · Date: ${state.targetDate}`
        : `${rows.length} of ${state.players.length} Grandmasters · Date: ${state.targetDate}`;
  }

  function applyPayload(data) {
    state.players = data.players || [];
    state.summary = data.summary || null;
    state.todayDhaka = data.todayDhaka || state.todayDhaka;
    state.targetDate = data.targetDate || state.targetDate;
    state.fetchedAt = data.fetchedAt || null;
    els.dateInput.value = state.targetDate;
    els.dateInput.max = state.todayDhaka;
    renderSummary();
    renderTable();
  }

  function hydrateCache(dateStr) {
    try {
      const raw = localStorage.getItem(CACHE_PREFIX + dateStr);
      if (!raw) return false;
      const cached = JSON.parse(raw);
      if (cached && Array.isArray(cached.players)) {
        applyPayload(cached);
        if (cached.players.length > 0) {
          els.statusDot.className = 'dot warn';
          els.statusText.textContent = 'Refreshing live…';
        }
        return true;
      }
    } catch (_) {
      return false;
    }
    return false;
  }

  function clearGmCache() {
    try {
      for (let i = localStorage.length - 1; i >= 0; i -= 1) {
        const k = localStorage.key(i);
        if (k && k.startsWith(CACHE_PREFIX)) localStorage.removeItem(k);
      }
    } catch (_) {
      // Ignore storage errors
    }
  }

  async function syncBatches(usernames, targetDate, { fresh = false } = {}) {
    if (!usernames.length) return;
    const runId = ++state.syncRunId;
    els.refreshLiveBtn.disabled = true;
    els.syncProgressPanel.hidden = false;
    els.statusDot.className = 'dot warn';

    const byUsername = new Map(state.players.map((p, idx) => [p.username, idx]));
    let done = 0;

    try {
      for (let i = 0; i < usernames.length; i += SYNC_BATCH_SIZE) {
        if (state.syncRunId !== runId) return;
        const slice = usernames.slice(i, i + SYNC_BATCH_SIZE);
        const pct = Math.round((done / usernames.length) * 100);
        els.syncProgressFill.style.width = `${pct}%`;
        els.syncProgressText.textContent = `Syncing live Chess.com data: ${done} / ${usernames.length} GMs (${pct}%)…`;
        els.statusText.textContent = `Syncing ${done}/${usernames.length}…`;

        const qs = new URLSearchParams({
          gm: '1',
          date: targetDate,
          usernames: slice.join(','),
        });
        if (fresh) qs.set('fresh', '1');

        const res = await fetch(`${API_BASE}/api/chess-players?${qs.toString()}`);
        const data = await res.json();
        if (state.syncRunId !== runId) return;
        if (!res.ok || data.ok === false) {
          throw new Error(data.error || `HTTP ${res.status}`);
        }

        for (const updated of data.players || []) {
          const idx = byUsername.get(updated.username);
          if (idx !== undefined) {
            state.players[idx] = updated;
          }
        }
        done += slice.length;
        state.fetchedAt = data.fetchedAt || new Date().toISOString();
        state.summary = recomputeSummary(state.players);
        renderSummary();
        renderTable();
      }

      if (state.syncRunId !== runId) return;
      els.syncProgressFill.style.width = '100%';
      els.syncProgressText.textContent = `Synced all ${usernames.length} GMs live.`;
      try {
        localStorage.setItem(
          CACHE_PREFIX + targetDate,
          JSON.stringify({
            ok: true,
            todayDhaka: state.todayDhaka,
            targetDate,
            fetchedAt: state.fetchedAt,
            summary: state.summary,
            players: state.players,
          })
        );
      } catch (_) {
        // Ignore quota errors
      }
      setTimeout(() => {
        if (state.syncRunId === runId) els.syncProgressPanel.hidden = true;
      }, 900);
    } catch (err) {
      if (state.syncRunId !== runId) return;
      els.syncProgressPanel.hidden = true;
      els.statusDot.className = 'dot err';
      els.statusText.textContent = 'Sync interrupted';
      showAlert(`Partial sync notice: ${err.message}`, 'error');
    } finally {
      if (state.syncRunId === runId) {
        els.refreshLiveBtn.disabled = false;
      }
    }
  }

  async function loadGm({ date = state.targetDate, fresh = false } = {}) {
    const runId = ++state.syncRunId;
    hideAlert();
    els.syncProgressPanel.hidden = true;
    els.refreshLiveBtn.disabled = true;
    els.statusDot.className = 'dot warn';
    els.statusText.textContent = fresh ? 'Syncing live from Chess.com…' : 'Loading…';

    try {
      const qs = new URLSearchParams({ gm: '1', date });
      if (fresh && state.players.length <= 20) qs.set('fresh', '1');
      const res = await fetch(`${API_BASE}/api/chess-players?${qs.toString()}`);
      const data = await res.json();
      if (state.syncRunId !== runId) return;
      if (!res.ok || data.ok === false) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      applyPayload(data);
      try {
        localStorage.setItem(CACHE_PREFIX + data.targetDate, JSON.stringify(data));
      } catch (_) {
        // Ignore quota errors
      }

      const queue = fresh && data.players.length > 20
        ? data.players.map((p) => p.username)
        : (data.staleUsernames || []);

      if (queue.length > 0) {
        await syncBatches(queue, data.targetDate, { fresh });
      }
    } catch (err) {
      els.statusDot.className = 'dot err';
      els.statusText.textContent = 'Error loading';
      showAlert(`Failed to fetch GM tracker stats: ${err.message}`, 'error');
    } finally {
      if (state.syncRunId === runId) {
        els.refreshLiveBtn.disabled = false;
      }
    }
  }

  async function addGmPlayers(rawInput) {
    const tokens = parseInputTokens(rawInput);
    if (!tokens.length) {
      showAlert('Please enter at least one valid Chess.com username or profile URL.', 'error');
      return;
    }

    state.busy = true;
    els.addPlayerBtn.disabled = true;
    els.bulkSubmitBtn.disabled = true;
    els.addUsernameInput.disabled = true;

    const CHUNK = 15;
    const allAdded = [];
    const allExists = [];
    const allFailed = [];
    let totalMembers = state.players.length;

    try {
      for (let i = 0; i < tokens.length; i += CHUNK) {
        const slice = tokens.slice(i, i + CHUNK);
        showAlert(
          `Verifying & adding GMs ${i + 1}–${Math.min(i + CHUNK, tokens.length)} of ${tokens.length}…`,
          'info'
        );
        const res = await fetch(`${API_BASE}/api/chess-players`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'gm_add', usernames: slice }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.ok === false) {
          throw new Error(data.error || `HTTP ${res.status}`);
        }
        allAdded.push(...(data.added || []));
        allExists.push(...(data.alreadyExists || []));
        allFailed.push(...(data.failed || []));
        if (typeof data.totalMembers === 'number') totalMembers = data.totalMembers;
      }

      els.addUsernameInput.value = '';
      els.bulkTextarea.value = '';
      els.bulkCountHint.textContent = '0 usernames detected';
      els.bulkPanel.hidden = true;
      clearGmCache();

      const parts = [];
      if (allAdded.length) parts.push(`Added ${allAdded.length}: ${allAdded.slice(0, 6).map((u) => `@${u}`).join(', ')}${allAdded.length > 6 ? '…' : ''}`);
      if (allExists.length) parts.push(`Already listed (${allExists.length})`);
      if (allFailed.length) parts.push(`Failed (${allFailed.length}): ${allFailed.slice(0, 3).map((f) => `@${f.username} (${f.error})`).join('; ')}`);

      if (allAdded.length) {
        showAlert(`${parts.join(' · ')}. Syncing live stats…`, 'success');
        await loadGm({ date: state.targetDate, fresh: false });
        showAlert(`${parts.join(' · ')} · Roster: ${totalMembers} GM${totalMembers === 1 ? '' : 's'}.`, 'success');
      } else {
        showAlert(parts.join(' · ') || 'No new GMs added.', allFailed.length ? 'error' : 'info');
      }
    } catch (err) {
      showAlert(`Failed to add GM username(s): ${err.message}`, 'error');
    } finally {
      state.busy = false;
      els.addPlayerBtn.disabled = false;
      els.bulkSubmitBtn.disabled = false;
      els.addUsernameInput.disabled = false;
    }
  }

  async function removeGmPlayer(username) {
    if (state.busy) return;
    if (!window.confirm(`Remove @${username} from the GM Roster?`)) return;
    state.busy = true;
    showAlert(`Removing @${username}…`, 'info');
    try {
      const res = await fetch(`${API_BASE}/api/chess-players`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'gm_remove', username }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.ok === false) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      clearGmCache();
      await loadGm({ date: state.targetDate, fresh: false });
      showAlert(`Removed @${username} (${data.totalMembers} remaining).`, 'success');
    } catch (err) {
      showAlert(`Failed to remove @${username}: ${err.message}`, 'error');
    } finally {
      state.busy = false;
    }
  }

  function openGamesModal(username) {
    const p = state.players.find((x) => x.username === username);
    if (!p) return;

    const onlineInfo = formatRelativeOnline(p.lastOnline);
    const titleStr = p.title ? `[${p.title}] ` : '';
    els.gamesModal.hidden = false;
    els.gamesModalTitle.textContent = `${titleStr}${p.displayName || p.username}`;
    els.modalSubtitle.textContent =
      `@${p.username}${p.countryCode ? ` (${p.countryCode})` : ''} · ${onlineInfo.label} · ${p.totalMatches} match${p.totalMatches === 1 ? '' : 'es'} on ${state.targetDate} (${p.wins}W / ${p.losses}L / ${p.draws}D)`;

    const avatarHref = safeHttpUrl(p.avatarUrl);
    if (avatarHref) {
      els.modalAvatar.src = avatarHref;
      els.modalAvatar.hidden = false;
      els.modalAvatarFallback.hidden = true;
    } else {
      els.modalAvatar.hidden = true;
      els.modalAvatarFallback.hidden = false;
      els.modalAvatarFallback.textContent = getInitials(p.displayName, p.username);
    }

    const bf = p.byFormat || {};
    const fmtChips = ['rapid', 'blitz', 'bullet', 'daily', 'other']
      .map((fmt) => {
        const b = bf[fmt];
        if (!b || !b.matches) return '';
        return `<span class="fmt-pill">${fmt.toUpperCase()}: ${b.matches} (${b.wins}W / ${b.losses}L${b.draws ? ` / ${b.draws}D` : ''})</span>`;
      })
      .filter(Boolean)
      .join('');
    els.modalFormatPills.innerHTML = fmtChips || '<span class="muted-hint">No games played on this date.</span>';

    const games = p.games || [];
    if (!games.length) {
      els.gamesTableBody.innerHTML = `<tr><td colspan="7" class="empty-cell">No matches played on ${escapeHtml(state.targetDate)}.</td></tr>`;
      return;
    }

    els.gamesTableBody.innerHTML = games
      .map((g) => {
        const outcomeCls =
          g.outcome === 'win' ? 'outcome-win' : g.outcome === 'draw' ? 'outcome-draw' : 'outcome-loss';
        const sideLabel = g.color === 'white' ? '♔ White' : '♚ Black';
        const oppLabel = `${escapeHtml(g.opponentUsername)}${g.opponentRating ? ` (${g.opponentRating})` : ''}`;
        const linkHtml = safeHttpUrl(g.url)
          ? `<a class="profile-ext" href="${escapeHtml(g.url)}" target="_blank" rel="noopener noreferrer">Open ↗</a>`
          : '—';
        return `
          <tr>
            <td>${escapeHtml(formatDhakaTime(g.endTime))}</td>
            <td><strong>${escapeHtml(g.timeClass.toUpperCase())}</strong>${g.rated ? '' : ' <span class="muted-hint">(unrated)</span>'}</td>
            <td>${sideLabel}</td>
            <td>${oppLabel}</td>
            <td><span class="outcome-badge ${outcomeCls}">${escapeHtml(g.outcome)}</span></td>
            <td>${escapeHtml(g.resultCode)}</td>
            <td class="col-actions">${linkHtml}</td>
          </tr>
        `;
      })
      .join('');
  }

  function exportCsv() {
    const rows = getFilteredAndSortedPlayers();
    const headers = [
      'Rank #',
      'Title',
      'Name',
      'Username',
      'Country',
      'Online Status',
      'Last Online (Dhaka)',
      'Date (Dhaka)',
      'Rapid Rating',
      'Blitz Rating',
      'Bullet Rating',
      'Daily Rating',
      'Matches Played',
      'Wins',
      'Losses',
      'Draws',
      'Win %',
    ];
    const csvCell = (val) => {
      const s = String(val ?? '');
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [
      headers.map(csvCell).join(','),
      ...rows.map((p, idx) => [
        idx + 1,
        p.title || '',
        p.displayName,
        p.username,
        p.countryCode || '',
        formatRelativeOnline(p.lastOnline).label,
        formatDhakaDateTime(p.lastOnline),
        state.targetDate,
        p.rapidRating ?? '',
        p.blitzRating ?? '',
        p.bulletRating ?? '',
        p.dailyRating ?? '',
        p.totalMatches,
        p.wins,
        p.losses,
        p.draws,
        p.winRate ?? '',
      ].map(csvCell).join(',')),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gm-chess-${state.targetDate}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  // Events
  els.themeToggleBtn.addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme');
    applyTheme(cur === 'light' ? 'dark' : 'light');
  });

  els.dateInput.addEventListener('change', () => {
    if (!els.dateInput.value) return;
    state.targetDate = els.dateInput.value;
    hydrateCache(state.targetDate);
    loadGm({ date: state.targetDate });
  });

  els.todayBtn.addEventListener('click', () => {
    const today = getLocalDhakaDateString(0);
    state.targetDate = today;
    els.dateInput.value = today;
    hydrateCache(today);
    loadGm({ date: today, fresh: true });
  });

  els.yesterdayBtn.addEventListener('click', () => {
    const yest = getLocalDhakaDateString(-1);
    state.targetDate = yest;
    els.dateInput.value = yest;
    hydrateCache(yest);
    loadGm({ date: yest });
  });

  els.searchInput.addEventListener('input', (e) => {
    state.search = e.target.value;
    renderTable();
  });

  document.querySelectorAll('.sort-pills .pill-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.sortKey = btn.dataset.sortPreset || 'blitzRating';
      state.sortDir = 'desc';
      renderTable();
    });
  });

  els.addPlayerForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!state.busy) addGmPlayers(els.addUsernameInput.value);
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
    if (!state.busy) addGmPlayers(els.bulkTextarea.value);
  });

  els.refreshLiveBtn.addEventListener('click', () => {
    if (state.players.length > 20) {
      syncBatches(state.players.map((p) => p.username), state.targetDate, { fresh: true });
    } else {
      loadGm({ date: state.targetDate, fresh: true });
    }
  });

  els.exportCsvBtn.addEventListener('click', exportCsv);
  els.alertBannerClose.addEventListener('click', hideAlert);

  els.gmTable.querySelectorAll('thead th.sortable').forEach((th) => {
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

  els.gmTableBody.addEventListener('click', (e) => {
    if (e.target.closest('a')) return;
    if (e.target.closest('#emptyQuickAddFocus')) {
      els.addUsernameInput.focus();
      return;
    }
    if (e.target.closest('#emptyBulkOpen')) {
      els.bulkPanel.hidden = false;
      els.bulkTextarea.focus();
      return;
    }
    const removeBtn = e.target.closest('.row-remove-btn');
    if (removeBtn) {
      e.stopPropagation();
      removeGmPlayer(removeBtn.dataset.username);
      return;
    }
    const row = e.target.closest('tr.player-row');
    if (row && row.dataset.username) {
      openGamesModal(row.dataset.username);
    }
  });

  els.gamesCloseBtn.addEventListener('click', () => {
    els.gamesModal.hidden = true;
  });
  els.gamesModal.addEventListener('click', (e) => {
    if (e.target === els.gamesModal) els.gamesModal.hidden = true;
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !els.gamesModal.hidden) {
      els.gamesModal.hidden = true;
    }
  });

  // Boot
  applyTheme(localStorage.getItem(STORAGE_THEME_KEY) || 'dark');
  els.dateInput.value = state.targetDate;
  hydrateCache(state.targetDate);
  loadGm({ date: state.targetDate });
})();
