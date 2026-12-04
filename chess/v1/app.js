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
  const STORAGE_CACHE_KEY = 'chess_tracker_sheet_cache_v2';

  const DEFAULT_MAX_TIER_IDX = 38; // Tier A (0: 2000+) .. Tier Z (25: 750-799) .. Tier 39 (38: 100-149)
  const PREVIEW_LIMIT = 25;

  const state = {
    players: [],
    todayDhaka: null,
    activeDate: null,
    lastSync: null,
    summary: null,
    format: 'rapid',
    selectedTier: 'all',
    moveFilter: 'all',
    search: '',
    expandAll: false,
    tierMapVisible: true,
    expandedTiers: new Set(),
    adminPasscode: localStorage.getItem(STORAGE_PASSCODE_KEY) || '',
    busy: false,
    pendingAfterUnlock: null,
    activeHistory: null,
  };

  const els = {
    lastSyncDot: document.getElementById('lastSyncDot'),
    lastSyncText: document.getElementById('lastSyncText'),
    themeToggleBtn: document.getElementById('themeToggleBtn'),
    adminToggleBtn: document.getElementById('adminToggleBtn'),
    tabCountRapid: document.getElementById('tabCountRapid'),
    tabCountBlitz: document.getElementById('tabCountBlitz'),
    tabCountBullet: document.getElementById('tabCountBullet'),
    fmtLeaderBtn: document.getElementById('fmtLeaderBtn'),
    fmtGainerBtn: document.getElementById('fmtGainerBtn'),
    fmtLoserBtn: document.getElementById('fmtLoserBtn'),
    activeDateLabel: document.getElementById('activeDateLabel'),
    fmtSyncedStat: document.getElementById('fmtSyncedStat'),
    tierMapSummary: document.getElementById('tierMapSummary'),
    tierMapToggleBtn: document.getElementById('tierMapToggleBtn'),
    tierCardsGrid: document.getElementById('tierCardsGrid'),
    searchInput: document.getElementById('searchInput'),
    moveAllBtn: document.getElementById('moveAllBtn'),
    movePromotedBtn: document.getElementById('movePromotedBtn'),
    moveDemotedBtn: document.getElementById('moveDemotedBtn'),
    moveGainersBtn: document.getElementById('moveGainersBtn'),
    moveLosersBtn: document.getElementById('moveLosersBtn'),
    showAllToggleBtn: document.getElementById('showAllToggleBtn'),
    refreshBtn: document.getElementById('refreshBtn'),
    exportCsvBtn: document.getElementById('exportCsvBtn'),
    adminControls: document.getElementById('adminControls'),
    syncAllBtn: document.getElementById('syncAllBtn'),
    statusBanner: document.getElementById('statusBanner'),
    statusBannerText: document.getElementById('statusBannerText'),
    statusBannerClose: document.getElementById('statusBannerClose'),
    tiersContainer: document.getElementById('tiersContainer'),
    footerSummary: document.getElementById('footerSummary'),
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

  /**
   * 0 -> Tier A (2000+)
   * 1 -> Tier B (1950-1999)
   * ...
   * 25 -> Tier Z (750-799)
   * 26 -> Tier 27 (700-749)
   * ...
   * 38 -> Tier 39 (100-149)
   */
  function getTierIndex(rating) {
    if (rating === null || rating === undefined || Number.isNaN(Number(rating))) return null;
    const n = Math.floor(Number(rating));
    if (n >= 2000) return 0;
    return Math.floor((1999 - n) / 50) + 1;
  }

  function tierIdFromIndex(idx) {
    if (idx === null || idx === undefined) return null;
    return idx < 26 ? String.fromCharCode(65 + idx) : String(idx + 1);
  }

  function tierRangeFromIndex(idx) {
    if (idx === 0) return '2000+';
    const min = 2000 - 50 * idx;
    const max = min + 49;
    return `${min}–${max}`;
  }

  function tierBandClass(idx) {
    if (idx === 0) return 'tier-band-0';
    if (idx <= 5) return 'tier-band-1';
    if (idx <= 10) return 'tier-band-2';
    if (idx <= 20) return 'tier-band-3';
    if (idx <= 25) return 'tier-band-4';
    return 'tier-band-5';
  }

  function getTierInfo(rating) {
    const idx = getTierIndex(rating);
    if (idx === null) return null;
    return {
      idx,
      id: tierIdFromIndex(idx),
      label: `Tier ${tierIdFromIndex(idx)}`,
      range: tierRangeFromIndex(idx),
      bandClass: tierBandClass(idx),
    };
  }

  function getTierMove(currRating, delta) {
    const currIdx = getTierIndex(currRating);
    if (currIdx === null || typeof delta !== 'number') return null;
    const prevRating = currRating - delta;
    const prevIdx = getTierIndex(prevRating);
    if (prevIdx === null || prevIdx === currIdx) return null;
    return {
      type: currIdx < prevIdx ? 'promoted' : 'demoted',
      from: tierIdFromIndex(prevIdx),
      to: tierIdFromIndex(currIdx),
      prevRating,
    };
  }

  function formatKeySet(fmt) {
    if (fmt === 'blitz') {
      return { rating: 'blitzRating', rank: 'blitzRank', rankDelta: 'blitzRankDelta', delta: 'blitzDelta' };
    }
    if (fmt === 'bullet') {
      return { rating: 'bulletRating', rank: 'bulletRank', rankDelta: 'bulletRankDelta', delta: 'bulletDelta' };
    }
    return { rating: 'rapidRating', rank: 'rapidRank', rankDelta: 'rapidRankDelta', delta: 'rapidDelta' };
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

  function getInitials(name, username) {
    const src = (name || username || '?').trim();
    const parts = src.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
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
    if (rank === null || rank === undefined) return '<span class="rating-empty">—</span>';
    const topClass = rank <= 3 ? ' rank-top' : '';
    let deltaHtml = '';
    if (typeof rankDelta === 'number' && rankDelta !== 0) {
      const tip = refDate ? ` vs ${escapeHtml(refDate)}` : '';
      deltaHtml =
        rankDelta > 0
          ? `<span class="rank-delta rank-up" title="Climbed ${rankDelta} spot(s)${tip}">▲${rankDelta}</span>`
          : `<span class="rank-delta rank-down" title="Dropped ${Math.abs(rankDelta)} spot(s)${tip}">▼${Math.abs(rankDelta)}</span>`;
    }
    return `<span class="rank-wrap"><span class="rank-num${topClass}">#${rank}</span>${deltaHtml}</span>`;
  }

  function formatDeltaHtml(delta, refDate) {
    if (delta === null || delta === undefined) return '<span class="delta-badge delta-flat">—</span>';
    const tip = refDate === 'intraday' ? 'Intraday change' : refDate ? `Change vs ${escapeHtml(refDate)}` : '';
    if (delta > 0) return `<span class="delta-badge delta-up" title="${tip}">+${delta}</span>`;
    if (delta < 0) return `<span class="delta-badge delta-down" title="${tip}">${delta}</span>`;
    return `<span class="delta-badge delta-flat" title="${tip}">0</span>`;
  }

  function formatTierMoveHtml(tierInfo, move) {
    if (!tierInfo) return '<span class="rating-empty">—</span>';
    const badge = `<span class="tier-badge ${tierInfo.bandClass}">TIER ${escapeHtml(tierInfo.id)}</span>`;
    if (!move) return badge;
    if (move.type === 'promoted') {
      return `${badge}<span class="promo-pill promo-up" title="Promoted from ${move.prevRating} (Tier ${escapeHtml(move.from)})">⬆ ${escapeHtml(move.from)} → ${escapeHtml(move.to)}</span>`;
    }
    return `${badge}<span class="promo-pill promo-down" title="Demoted from ${move.prevRating} (Tier ${escapeHtml(move.from)})">⬇ ${escapeHtml(move.from)} → ${escapeHtml(move.to)}</span>`;
  }

  function formatOtherFormatsHtml(p, activeFmt) {
    const others = [
      { id: 'rapid', tag: 'R', rating: p.rapidRating },
      { id: 'blitz', tag: 'B', rating: p.blitzRating },
      { id: 'bullet', tag: 'Bu', rating: p.bulletRating },
    ].filter((x) => x.id !== activeFmt);

    return `<div class="other-fmt-wrap">${others
      .map((o) => {
        const ti = getTierInfo(o.rating);
        const val = ti ? `${o.rating} (${ti.id})` : '—';
        return `<span class="other-pill">${o.tag}: <strong>${val}</strong></span>`;
      })
      .join('')}</div>`;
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
    els.themeToggleBtn.textContent = resolved === 'light' ? '🌙 Dark Mode' : '☀ Light Mode';
  }

  function updateAdminUI() {
    const unlocked = Boolean(state.adminPasscode);
    els.adminControls.hidden = !unlocked;
    els.adminToggleBtn.textContent = unlocked ? '🔓 Lock Admin' : '🔒 Admin Unlock';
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

  function buildFormatTierData() {
    const keys = formatKeySet(state.format);
    const buckets = new Map();
    const promoInTier = new Map();
    const demoInTier = new Map();
    let maxIdx = DEFAULT_MAX_TIER_IDX;
    let totalPromoted = 0;
    let totalDemoted = 0;
    let totalRated = 0;

    for (const p of state.players) {
      const rating = p[keys.rating];
      const tierInfo = getTierInfo(rating);
      if (!tierInfo) continue;
      totalRated += 1;
      if (tierInfo.idx > maxIdx) maxIdx = tierInfo.idx;

      if (!buckets.has(tierInfo.id)) buckets.set(tierInfo.id, []);
      const delta = p[keys.delta];
      const move = getTierMove(rating, delta);

      if (move) {
        if (move.type === 'promoted') {
          totalPromoted += 1;
          promoInTier.set(tierInfo.id, (promoInTier.get(tierInfo.id) || 0) + 1);
        } else {
          totalDemoted += 1;
          demoInTier.set(tierInfo.id, (demoInTier.get(tierInfo.id) || 0) + 1);
        }
      }

      buckets.get(tierInfo.id).push({
        player: p,
        rating,
        rank: p[keys.rank],
        rankDelta: p[keys.rankDelta],
        delta,
        tierInfo,
        move,
      });
    }

    const tierCatalog = [];
    for (let i = 0; i <= maxIdx; i += 1) {
      const id = tierIdFromIndex(i);
      const list = buckets.get(id) || [];
      list.sort(
        (a, b) =>
          (a.rank ?? 999999) - (b.rank ?? 999999) ||
          b.rating - a.rating ||
          a.player.username.localeCompare(b.player.username)
      );
      tierCatalog.push({
        idx: i,
        id,
        label: `Tier ${id}`,
        range: tierRangeFromIndex(i),
        bandClass: tierBandClass(i),
        list,
        promoCount: promoInTier.get(id) || 0,
        demoCount: demoInTier.get(id) || 0,
      });
    }

    return {
      tierCatalog,
      totalPromoted,
      totalDemoted,
      totalRated,
    };
  }

  function setHighlightBtn(btn, item, mode) {
    if (!item) {
      btn.textContent = '—';
      btn.disabled = true;
      delete btn.dataset.username;
      btn.classList.remove('hl-up', 'hl-down');
      return;
    }
    btn.disabled = false;
    btn.dataset.username = item.username;
    btn.classList.remove('hl-up', 'hl-down');
    if (mode === 'leader') {
      btn.textContent = `${item.displayName} (${item.rating})`;
    } else if (mode === 'gainer') {
      btn.textContent = `${item.displayName} (+${item.delta})`;
      btn.classList.add('hl-up');
    } else {
      btn.textContent = `${item.displayName} (${item.delta})`;
      btn.classList.add('hl-down');
    }
    btn.title = `Click to view @${item.username} history`;
  }

  function renderHeaderAndTierGrid(tierData) {
    const fmts = state.summary?.formats || {};
    els.tabCountRapid.textContent = fmts.rapid?.ratedCount ?? '—';
    els.tabCountBlitz.textContent = fmts.blitz?.ratedCount ?? '—';
    els.tabCountBullet.textContent = fmts.bullet?.ratedCount ?? '—';

    const curFmt = fmts[state.format] || {};
    setHighlightBtn(els.fmtLeaderBtn, curFmt.leader, 'leader');
    setHighlightBtn(els.fmtGainerBtn, curFmt.topGainer, 'gainer');
    setHighlightBtn(els.fmtLoserBtn, curFmt.topLoser, 'loser');

    els.activeDateLabel.textContent = state.activeDate || state.todayDhaka || '—';
    if (state.summary) {
      els.fmtSyncedStat.textContent = `${state.summary.syncedTodayCount} / ${state.summary.totalPlayers}`;
    }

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
    } else if (state.players.length > 0) {
      els.lastSyncText.textContent = 'Live · Shared DB';
      els.lastSyncDot.className = 'dot ok';
    }

    const totalTiers = tierData.tierCatalog.length;
    const lastTier = tierData.tierCatalog[totalTiers - 1];
    els.tierMapSummary.textContent =
      `${state.format.toUpperCase()}: ${totalTiers} Tiers (A 2000+ → Z 750–799 → 27–${lastTier.id}) · Click any tier to filter`;

    els.tierCardsGrid.hidden = !state.tierMapVisible;
    els.tierMapToggleBtn.textContent = state.tierMapVisible ? 'Hide Tier Grid' : 'Show Tier Grid';

    els.tierCardsGrid.innerHTML = tierData.tierCatalog
      .map((t) => {
        const selectedClass = state.selectedTier === t.id ? ' is-selected' : '';
        const emptyClass = t.list.length === 0 ? ' is-empty' : '';
        const movesHtml =
          (t.promoCount ? `<span class="hl-up">⬆${t.promoCount}</span>` : '') +
          (t.demoCount ? `<span class="hl-down">⬇${t.demoCount}</span>` : '');
        return `
          <button type="button" class="tier-card${selectedClass}${emptyClass}" data-tier="${escapeHtml(t.id)}" title="${escapeHtml(t.label)} (${escapeHtml(t.range)})">
            <div class="tier-card-top">
              <span class="tier-badge ${t.bandClass}">TIER ${escapeHtml(t.id)}</span>
              <span class="tier-range">${escapeHtml(t.range)}</span>
            </div>
            <div class="tier-card-bottom">
              <strong class="tier-card-count">${t.list.length}</strong>
              <span class="tier-card-moves">${movesHtml}</span>
            </div>
          </button>
        `;
      })
      .join('');

    els.movePromotedBtn.textContent = `⬆ Promoted (${tierData.totalPromoted})`;
    els.moveDemotedBtn.textContent = `⬇ Demoted (${tierData.totalDemoted})`;
  }

  function matchesFilters(entry) {
    const q = state.search.trim().toLowerCase();
    if (q) {
      const nameMatch = entry.player.displayName && entry.player.displayName.toLowerCase().includes(q);
      const userMatch = entry.player.username.toLowerCase().includes(q);
      if (!nameMatch && !userMatch) return false;
    }

    if (state.moveFilter === 'promoted') return entry.move?.type === 'promoted';
    if (state.moveFilter === 'demoted') return entry.move?.type === 'demoted';
    if (state.moveFilter === 'gainers') return typeof entry.delta === 'number' && entry.delta > 0;
    if (state.moveFilter === 'losers') return typeof entry.delta === 'number' && entry.delta < 0;
    return true;
  }

  function buildTierRowHtml(entry, idx) {
    const p = entry.player;
    const avatarHref = safeHttpUrl(p.avatarUrl);
    const profileHref = `https://www.chess.com/member/${encodeURIComponent(p.username)}`;
    const initials = escapeHtml(getInitials(p.displayName, p.username));
    const avatarHtml = avatarHref
      ? `<img class="avatar-img" src="${escapeHtml(avatarHref)}" alt="${escapeHtml(p.displayName)}" loading="lazy" decoding="async" onerror="this.style.display='none';this.nextElementSibling.style.display='grid';" /><span class="avatar-fallback" style="display:none;">${initials}</span>`
      : `<span class="avatar-fallback">${initials}</span>`;
    const titleBadge = p.title ? `<span class="title-badge">${escapeHtml(p.title)}</span>` : '';
    const syncDot = p.syncedToday ? 'ok' : 'warn';

    return `
      <tr class="player-row" data-username="${escapeHtml(p.username)}">
        <td class="col-idx">${idx + 1}</td>
        <td class="col-rank">${formatRankHtml(entry.rank, entry.rankDelta, p.deltaRefDate)}</td>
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
              </div>
            </div>
          </div>
        </td>
        <td class="col-num"><span class="rating-val">${entry.rating}</span></td>
        <td class="col-delta">${formatDeltaHtml(entry.delta, p.deltaRefDate)}</td>
        <td class="col-move">${formatTierMoveHtml(entry.tierInfo, entry.move)}</td>
        <td class="col-other">${formatOtherFormatsHtml(p, state.format)}</td>
        <td class="col-sync">
          <span style="display:inline-flex;align-items:center;gap:6px;">
            <span class="dot ${syncDot}"></span>
            <span>${escapeHtml(formatDhakaTime(p.lastSyncedAt))}</span>
          </span>
        </td>
        <td class="col-actions">
          <button type="button" class="btn btn-ghost btn-sm row-hist-btn" data-username="${escapeHtml(p.username)}" title="View daily Tier history">📊</button>
        </td>
      </tr>
    `;
  }

  function render() {
    if (!state.players.length) {
      els.tiersContainer.innerHTML = '<div class="loading-box">No players loaded yet.</div>';
      return;
    }

    const tierData = buildFormatTierData();
    renderHeaderAndTierGrid(tierData);

    const activeTiers =
      state.selectedTier === 'all'
        ? tierData.tierCatalog
        : tierData.tierCatalog.filter((t) => t.id === state.selectedTier);
    const hasNarrowFilter = Boolean(state.search.trim()) || state.moveFilter !== 'all' || state.selectedTier !== 'all';

    let visibleCount = 0;
    const htmlSections = activeTiers
      .map((tierDef) => {
        let list = tierDef.list.filter(matchesFilters);

        if (state.moveFilter === 'gainers') {
          list = [...list].sort((a, b) => b.delta - a.delta);
        } else if (state.moveFilter === 'losers') {
          list = [...list].sort((a, b) => a.delta - b.delta);
        }

        visibleCount += list.length;

        // Hide empty tiers unless explicitly selected by clicking that single tier card
        if (list.length === 0 && state.selectedTier !== tierDef.id) {
          return '';
        }

        const isExpanded = state.expandAll || hasNarrowFilter || state.expandedTiers.has(tierDef.id);
        const shown = isExpanded ? list : list.slice(0, PREVIEW_LIMIT);

        const rowsHtml = shown.length
          ? shown.map((entry, idx) => buildTierRowHtml(entry, idx)).join('')
          : '<tr><td colspan="9" class="empty-cell">No players in this tier right now.</td></tr>';

        const expandBarHtml =
          list.length > PREVIEW_LIMIT
            ? `
              <div class="tier-expand-bar">
                <span class="muted-hint">Showing ${shown.length} of ${list.length} players in ${escapeHtml(tierDef.label)}</span>
                <button type="button" class="btn btn-outline btn-sm tier-expand-btn" data-tier="${escapeHtml(tierDef.id)}">
                  ${isExpanded ? `Collapse to top ${PREVIEW_LIMIT}` : `Show all ${list.length} players in ${escapeHtml(tierDef.label)} ↓`}
                </button>
              </div>
            `
            : '';

        return `
          <section class="tier-section" data-tier="${escapeHtml(tierDef.id)}">
            <div class="tier-section-head">
              <div class="tier-section-title">
                <span class="tier-badge ${tierDef.bandClass}">${escapeHtml(tierDef.label.toUpperCase())}</span>
                <h2>${escapeHtml(tierDef.range)}</h2>
                <span class="muted-hint">(${list.length} player${list.length === 1 ? '' : 's'})</span>
              </div>
              <div class="tier-section-meta">
                ${tierDef.promoCount ? `<span class="move-chip move-chip-promo">⬆ ${tierDef.promoCount} Promoted</span>` : ''}
                ${tierDef.demoCount ? `<span class="move-chip move-chip-demo">⬇ ${tierDef.demoCount} Demoted</span>` : ''}
              </div>
            </div>
            <div class="tier-table-scroll">
              <table class="tier-table">
                <thead>
                  <tr>
                    <th class="col-idx">Tier #</th>
                    <th class="col-rank">Global Rank</th>
                    <th>Player</th>
                    <th class="col-num">${state.format.toUpperCase()}</th>
                    <th class="col-delta">Δ</th>
                    <th class="col-move">Tier &amp; Promotion</th>
                    <th class="col-other">Other Formats</th>
                    <th class="col-sync">Last Sync</th>
                    <th class="col-actions">History</th>
                  </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
              </table>
            </div>
            ${expandBarHtml}
          </section>
        `;
      })
      .filter(Boolean)
      .join('');

    els.tiersContainer.innerHTML =
      htmlSections || '<div class="loading-box">No players match the selected Tier / Promotion / Search filters today.</div>';

    els.footerSummary.textContent = `Showing ${visibleCount} of ${tierData.totalRated} ${state.format.toUpperCase()}-rated players (${state.players.length} total in DB)`;
    els.showAllToggleBtn.textContent = state.expandAll ? '⇕ Collapse All' : '⇕ Expand All';
  }

  function applyPayload(data) {
    state.players = data.players || [];
    state.todayDhaka = data.todayDhaka || null;
    state.activeDate = data.activeDate || null;
    state.lastSync = data.lastSync || null;
    state.summary = data.summary || null;
    render();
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
    if (!silent) els.refreshBtn.disabled = true;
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
      if (!state.players.length) {
        els.tiersContainer.innerHTML = `<div class="loading-box">Error loading database: ${escapeHtml(err.message)}</div>`;
      }
    } finally {
      els.refreshBtn.disabled = false;
    }
  }

  async function syncAllPlayers() {
    if (!state.adminPasscode) {
      openPasscodeModal(() => syncAllPlayers());
      return;
    }
    const list = state.players.map((p) => p.username);
    if (!list.length) return;

    state.busy = true;
    els.syncAllBtn.disabled = true;
    const BATCH = 25;
    let totalSynced = 0;
    let totalFailed = 0;

    try {
      for (let i = 0; i < list.length; i += BATCH) {
        const chunk = list.slice(i, i + BATCH);
        const end = Math.min(i + BATCH, list.length);
        showStatus(`Syncing ratings & tiers (${i + 1}–${end} of ${list.length})…`);
        const res = await apiFetch('/api/chess-sync', {
          method: 'POST',
          body: JSON.stringify({ usernames: chunk, recordRun: end === list.length }),
        });
        totalSynced += res.synced || 0;
        totalFailed += res.failed || 0;
      }
      showStatus(
        `Sync complete: ${totalSynced} updated${totalFailed ? `, ${totalFailed} failed` : ''}. Tiers & promotions refreshed.`,
        totalFailed && !totalSynced ? 'error' : 'success'
      );
      await loadPlayers({ silent: true, fresh: true });
    } catch (err) {
      if (err.status === 401) {
        localStorage.removeItem(STORAGE_PASSCODE_KEY);
        state.adminPasscode = '';
        updateAdminUI();
        openPasscodeModal(() => syncAllPlayers());
      } else {
        showStatus(`Sync failed: ${err.message}`, 'error');
      }
    } finally {
      state.busy = false;
      els.syncAllBtn.disabled = false;
    }
  }

  function formatHistoryCell(rating, prevRating) {
    const ti = getTierInfo(rating);
    if (!ti) return '<span class="rating-empty">—</span>';
    const prevIdx = prevRating !== null && prevRating !== undefined ? getTierIndex(prevRating) : null;
    let moveTag = '';
    if (prevIdx !== null && prevIdx !== ti.idx) {
      const prevId = tierIdFromIndex(prevIdx);
      moveTag =
        ti.idx < prevIdx
          ? `<span class="promo-pill promo-up">⬆ ${escapeHtml(prevId)}→${escapeHtml(ti.id)}</span>`
          : `<span class="promo-pill promo-down">⬇ ${escapeHtml(prevId)}→${escapeHtml(ti.id)}</span>`;
    }
    return `<span class="tier-badge ${ti.bandClass}">${escapeHtml(ti.id)}</span>${moveTag}`;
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

      const rT = getTierInfo(p.rapidRating)?.id || '—';
      const bT = getTierInfo(p.blitzRating)?.id || '—';
      const buT = getTierInfo(p.bulletRating)?.id || '—';

      els.historyModalTitle.textContent = p.displayName || p.username;
      els.historySubtitle.textContent = `@${p.username} · Tiers: R ${rT} · B ${bT} · Bu ${buT}`;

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
        .map((row, idx) => {
          const prev = history[idx + 1];
          const prevRapid = prev ? prev.rapidRating : (typeof row.rapidDelta === 'number' && row.rapidRating !== null ? row.rapidRating - row.rapidDelta : null);
          const prevBlitz = prev ? prev.blitzRating : (typeof row.blitzDelta === 'number' && row.blitzRating !== null ? row.blitzRating - row.blitzDelta : null);
          const prevBullet = prev ? prev.bulletRating : (typeof row.bulletDelta === 'number' && row.bulletRating !== null ? row.bulletRating - row.bulletDelta : null);

          return `
            <tr>
              <td><strong>${escapeHtml(row.snapshotDate)}</strong></td>
              <td class="col-num">${row.rapidRating ?? '—'} ${formatDeltaHtml(row.rapidDelta, '')}</td>
              <td>${formatHistoryCell(row.rapidRating, prevRapid)}</td>
              <td class="col-num">${row.blitzRating ?? '—'} ${formatDeltaHtml(row.blitzDelta, '')}</td>
              <td>${formatHistoryCell(row.blitzRating, prevBlitz)}</td>
              <td class="col-num">${row.bulletRating ?? '—'} ${formatDeltaHtml(row.bulletDelta, '')}</td>
              <td>${formatHistoryCell(row.bulletRating, prevBullet)}</td>
              <td class="col-sync">${escapeHtml(formatDhakaTime(row.syncedAt))}</td>
            </tr>
          `;
        })
        .join('');
    } catch (err) {
      els.historySubtitle.textContent = err.message;
      els.historyTableBody.innerHTML = `<tr><td colspan="8" class="empty-cell">${escapeHtml(err.message)}</td></tr>`;
    }
  }

  function downloadCsv(filename, headers, rows) {
    const csvCell = (val) => {
      const str = String(val ?? '');
      return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
    };
    const lines = [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))];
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

  function exportActiveCsv() {
    const tierData = buildFormatTierData();
    const activeTiers =
      state.selectedTier === 'all'
        ? tierData.tierCatalog
        : tierData.tierCatalog.filter((t) => t.id === state.selectedTier);
    const headers = [
      'Format',
      'Tier',
      'Tier Range',
      'Tier #',
      'Global Format Rank',
      'Rank Change',
      'Name',
      'Username',
      'Rating',
      'Daily Delta',
      'Promotion / Demotion',
      'Previous Tier',
      'Last Synced (Dhaka)',
    ];

    const csvRows = [];
    for (const tierDef of activeTiers) {
      const list = tierDef.list.filter(matchesFilters);
      list.forEach((entry, idx) => {
        csvRows.push([
          state.format.toUpperCase(),
          entry.tierInfo.id,
          entry.tierInfo.range,
          idx + 1,
          entry.rank ?? '',
          entry.rankDelta ?? '',
          entry.player.displayName,
          entry.player.username,
          entry.rating,
          entry.delta ?? '',
          entry.move ? entry.move.type.toUpperCase() : '',
          entry.move ? entry.move.from : '',
          formatDhakaTime(entry.player.lastSyncedAt),
        ]);
      });
    }

    downloadCsv(`chess-${state.format}-50pt-tiers-${state.activeDate || 'export'}.csv`, headers, csvRows);
  }

  function exportHistoryCsv() {
    if (!state.activeHistory) return;
    const { player, history } = state.activeHistory;
    const headers = ['Date', 'Rapid', 'Rapid Tier', 'Rapid Delta', 'Blitz', 'Blitz Tier', 'Blitz Delta', 'Bullet', 'Bullet Tier', 'Bullet Delta'];
    const rows = (history || []).map((h) => [
      h.snapshotDate,
      h.rapidRating ?? '',
      getTierInfo(h.rapidRating)?.id ?? '',
      h.rapidDelta ?? '',
      h.blitzRating ?? '',
      getTierInfo(h.blitzRating)?.id ?? '',
      h.blitzDelta ?? '',
      h.bulletRating ?? '',
      getTierInfo(h.bulletRating)?.id ?? '',
      h.bulletDelta ?? '',
    ]);
    downloadCsv(`chess-tier-history-${player.username}.csv`, headers, rows);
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
        headers: { 'Content-Type': 'application/json', 'X-Admin-Passcode': code },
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

  document.querySelectorAll('.format-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const fmt = tab.dataset.format;
      if (!fmt || state.format === fmt) return;
      state.format = fmt;
      state.selectedTier = 'all';
      state.expandedTiers.clear();
      document.querySelectorAll('.format-tab').forEach((t) => {
        const active = t.dataset.format === fmt;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', String(active));
      });
      render();
    });
  });

  els.tierMapToggleBtn.addEventListener('click', () => {
    state.tierMapVisible = !state.tierMapVisible;
    render();
  });

  els.tierCardsGrid.addEventListener('click', (e) => {
    const card = e.target.closest('.tier-card');
    if (!card) return;
    const tid = card.dataset.tier;
    state.selectedTier = state.selectedTier === tid ? 'all' : tid;
    render();
  });

  document.querySelectorAll('.pill-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.moveFilter = btn.dataset.move || 'all';
      if (state.moveFilter === 'all') {
        state.selectedTier = 'all';
      }
      document.querySelectorAll('.pill-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
      render();
    });
  });

  els.searchInput.addEventListener('input', (e) => {
    state.search = e.target.value;
    render();
  });

  els.showAllToggleBtn.addEventListener('click', () => {
    state.expandAll = !state.expandAll;
    render();
  });

  els.refreshBtn.addEventListener('click', () => loadPlayers({ fresh: true }));
  els.exportCsvBtn.addEventListener('click', exportActiveCsv);
  els.syncAllBtn.addEventListener('click', () => {
    if (!state.busy) syncAllPlayers();
  });
  els.statusBannerClose.addEventListener('click', hideStatus);

  [els.fmtLeaderBtn, els.fmtGainerBtn, els.fmtLoserBtn].forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.username) openPlayerHistory(btn.dataset.username);
    });
  });

  els.tiersContainer.addEventListener('click', (e) => {
    if (e.target.closest('a')) return;

    const expandBtn = e.target.closest('.tier-expand-btn');
    if (expandBtn) {
      const tid = expandBtn.dataset.tier;
      if (state.expandedTiers.has(tid)) state.expandedTiers.delete(tid);
      else state.expandedTiers.add(tid);
      render();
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
