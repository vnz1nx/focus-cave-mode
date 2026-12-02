(() => {
  'use strict';

  const { STORAGE_KEY, mergeWithDefaults, normalizeText, evaluateVideo } = globalThis.MODO_CAVERNA;

  let currentState = mergeWithDefaults(null);
  let lastUrl = location.href;
  let filterScheduled = false;
  let observer = null;
  let panelTimerInterval = null;
  const countedNodes = new WeakSet();
  let hiddenInCurrentSearch = 0;
  let revealCurrentSearch = false;

  const VIDEO_CARD_SELECTOR = [
    'ytd-video-renderer',
    'ytd-compact-video-renderer',
    'ytd-rich-item-renderer',
    'ytd-grid-video-renderer',
    'yt-lockup-view-model'
  ].join(', ');

  function getPageType() {
    const path = location.pathname;
    if (path === '/' || path === '') return 'home';
    if (path.startsWith('/shorts')) return 'shorts';
    if (path.startsWith('/watch')) return 'watch';
    if (path.startsWith('/results')) return 'search';
    if (path.startsWith('/feed/subscriptions')) return 'subscriptions';
    return 'other';
  }

  function isEffectivelyEnabled(state) {
    if (!state.enabled) return false;
    if (state.endsAt && Date.now() >= state.endsAt) return false;
    return true;
  }

  function formatRemainingTime(endsAt) {
    if (!endsAt) return 'Sem limite';
    const diff = endsAt - Date.now();
    if (diff <= 0) return 'Encerrando...';
    const totalSec = Math.ceil(diff / 1000);
    const hours = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (hours > 0) {
      return `${hours}h ${String(mins).padStart(2, '0')}m`;
    }
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function incrementStat(key, amount = 1) {
    try {
      chrome.runtime.sendMessage({ type: 'INCREMENT_STAT', key, amount }, () => {
        // Ignora erro caso SW esteja reiniciando
        void chrome.runtime.lastError;
      });
    } catch {
      // Contexto invalidado após reload da extensão
    }
  }

  function applyRootClasses() {
    const root = document.documentElement;
    const active = isEffectivelyEnabled(currentState);
    const pageType = getPageType();

    root.dataset.mcPage = pageType;
    root.classList.toggle('mc-active', active);
    root.classList.toggle('mc-block-shorts', active && currentState.options.blockShorts);
    root.classList.toggle('mc-replace-home', active && currentState.options.replaceHome);
    root.classList.toggle('mc-filter-learning', active && currentState.options.filterLearningOnly);
    root.classList.toggle('mc-hide-sidebar', active && currentState.options.hideSidebar);
    root.classList.toggle('mc-hide-comments', active && currentState.options.hideComments);
    root.classList.toggle('mc-hide-endscreen', active && currentState.options.hideEndscreen);
    root.classList.toggle('mc-hide-notifications', active && currentState.options.hideNotifications);
    root.classList.toggle('mc-reveal-filtered', revealCurrentSearch);
  }

  function redirectShortsIfNeeded() {
    if (!isEffectivelyEnabled(currentState)) return false;
    if (!currentState.options.blockShorts) return false;
    if (!location.pathname.startsWith('/shorts')) return false;

    incrementStat('shortsBlocked', 1);
    location.replace('https://www.youtube.com/?mc_blocked=shorts');
    return true;
  }

  function navigateToSearch(query) {
    const clean = String(query || '').trim();
    if (!clean) return;
    location.href = `https://www.youtube.com/results?search_query=${encodeURIComponent(clean)}`;
  }

  function removeHomePanel() {
    const existing = document.getElementById('mc-home-panel');
    if (existing) existing.remove();
    if (panelTimerInterval) {
      clearInterval(panelTimerInterval);
      panelTimerInterval = null;
    }
  }

  function updatePanelTimer() {
    const el = document.getElementById('mc-panel-timer');
    if (!el) return;
    if (!isEffectivelyEnabled(currentState)) {
      removeHomePanel();
      applyRootClasses();
      return;
    }
    el.textContent = currentState.endsAt
      ? `Restante: ${formatRemainingTime(currentState.endsAt)}`
      : 'Modo contínuo';
  }

  function renderHomePanel() {
    const active = isEffectivelyEnabled(currentState);
    const shouldShow = active && currentState.options.replaceHome && getPageType() === 'home';

    if (!shouldShow) {
      removeHomePanel();
      return;
    }

    if (!document.body) return;

    let panel = document.getElementById('mc-home-panel');
    if (panel) {
      updatePanelTimer();
      return;
    }

    panel = document.createElement('section');
    panel.id = 'mc-home-panel';
    panel.setAttribute('aria-label', 'Painel de Foco Modo Caverna');

    const header = document.createElement('div');
    header.className = 'mc-panel-header';

    const brand = document.createElement('div');
    brand.className = 'mc-panel-brand';

    const badge = document.createElement('span');
    badge.className = 'mc-panel-badge';
    const dot = document.createElement('span');
    dot.className = 'mc-panel-dot';
    badge.append(dot, document.createTextNode('Modo Caverna ativo'));
    brand.appendChild(badge);

    const timer = document.createElement('span');
    timer.id = 'mc-panel-timer';
    timer.className = 'mc-panel-timer';
    timer.textContent = currentState.endsAt
      ? `Restante: ${formatRemainingTime(currentState.endsAt)}`
      : 'Modo contínuo';

    header.append(brand, timer);
    panel.appendChild(header);

    const title = document.createElement('h1');
    title.className = 'mc-panel-title';
    title.textContent = 'Dopamina barata desligada. O que vamos estudar agora?';
    panel.appendChild(title);

    const subtitle = document.createElement('p');
    subtitle.className = 'mc-panel-subtitle';
    subtitle.textContent = 'Feed algorítmico e Shorts ocultados. Pesquise uma aula diretamente ou escolha um atalho de estudo abaixo.';
    panel.appendChild(subtitle);

    const params = new URLSearchParams(location.search);
    if (params.get('mc_blocked') === 'shorts') {
      const alertBox = document.createElement('div');
      alertBox.className = 'mc-alert-blocked';
      alertBox.textContent = 'Short bloqueado automaticamente — seu bloco de foco continua protegido.';
      panel.appendChild(alertBox);
    }

    const form = document.createElement('form');
    form.className = 'mc-search-form';

    const input = document.createElement('input');
    input.type = 'search';
    input.className = 'mc-search-input';
    input.placeholder = 'Ex.: SQL normalização FCC, Redes TCP/IP, Português crase...';
    input.setAttribute('aria-label', 'Buscar vídeo de estudo no YouTube');

    const submitBtn = document.createElement('button');
    submitBtn.type = 'submit';
    submitBtn.className = 'mc-search-btn';
    submitBtn.textContent = 'Buscar aula';

    form.append(input, submitBtn);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      navigateToSearch(input.value);
    });
    panel.appendChild(form);

    // Atalhos rápidos de estudo
    const shortcutsLabel = document.createElement('h2');
    shortcutsLabel.className = 'mc-section-label';
    shortcutsLabel.textContent = 'Atalhos rápidos de estudo';
    panel.appendChild(shortcutsLabel);

    const shortcutsGrid = document.createElement('div');
    shortcutsGrid.className = 'mc-shortcuts-grid';
    currentState.studyShortcuts.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mc-shortcut-btn';
      btn.textContent = item.label;
      btn.addEventListener('click', () => navigateToSearch(item.query));
      shortcutsGrid.appendChild(btn);
    });
    panel.appendChild(shortcutsGrid);

    // Canais liberados
    if (currentState.allowedChannels.length > 0) {
      const channelsLabel = document.createElement('h2');
      channelsLabel.className = 'mc-section-label';
      channelsLabel.textContent = 'Seus canais liberados';
      panel.appendChild(channelsLabel);

      const channelsWrap = document.createElement('div');
      channelsWrap.className = 'mc-channels-wrap';
      currentState.allowedChannels.slice(0, 14).forEach((channel) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'mc-channel-chip';
        chip.textContent = channel;
        chip.addEventListener('click', () => navigateToSearch(channel));
        channelsWrap.appendChild(chip);
      });
      panel.appendChild(channelsWrap);
    }

    const footer = document.createElement('div');
    footer.className = 'mc-panel-footer';

    const hint = document.createElement('span');
    hint.textContent = 'Ajuste filtros ou canais clicando no ícone da extensão.';

    const stats = document.createElement('div');
    stats.className = 'mc-panel-stats';
    stats.textContent = `Hoje · Shorts: ${currentState.stats.shortsBlocked} · Filtrados: ${currentState.stats.videosFiltered}`;

    footer.append(hint, stats);
    panel.appendChild(footer);

    const mountPoint = document.querySelector('ytd-page-manager') || document.body;
    mountPoint.prepend(panel);

    if (panelTimerInterval) clearInterval(panelTimerInterval);
    panelTimerInterval = setInterval(updatePanelTimer, 1000);
  }

  function extractCardData(card) {
    const shortLink = card.querySelector('a[href*="/shorts/"]');
    const isShort = Boolean(shortLink);

    const titleEl = card.querySelector(
      '#video-title, a#video-title-link, h3 a, .yt-lockup-metadata-view-model__title, a[title]'
    );
    const title = (
      titleEl?.getAttribute('title') ||
      titleEl?.getAttribute('aria-label') ||
      titleEl?.textContent ||
      ''
    ).trim();

    const channelEl = card.querySelector(
      'ytd-channel-name a, ytd-channel-name #text, #channel-name a, #channel-name #text, .yt-content-metadata-view-model__metadata-row a, .yt-content-metadata-view-model__metadata-row span'
    );
    const channel = (channelEl?.textContent || '').trim();

    const durationEl = card.querySelector(
      'ytd-thumbnail-overlay-time-status-renderer #text, badge-shape .badge-shape-wiz__text, .yt-badge-shape__text'
    );
    const durationText = (durationEl?.textContent || '').trim();

    return { title, channel, durationText, isShort };
  }

  function removeSearchBanner() {
    const existing = document.getElementById('mc-search-banner');
    if (existing) existing.remove();
  }

  function updateSearchBanner() {
    const active = isEffectivelyEnabled(currentState) && currentState.options.filterLearningOnly;
    if (!active || getPageType() !== 'search') {
      removeSearchBanner();
      return;
    }

    const container = document.querySelector('ytd-search #primary, ytd-two-column-search-results-renderer #primary');
    if (!container) return;

    let banner = document.getElementById('mc-search-banner');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'mc-search-banner';

      const info = document.createElement('div');
      info.className = 'mc-search-banner-info';

      const pill = document.createElement('span');
      pill.className = 'mc-search-banner-pill';
      pill.textContent = 'Modo Caverna';

      const msg = document.createElement('span');
      msg.id = 'mc-search-banner-msg';

      info.append(pill, msg);

      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.id = 'mc-search-toggle-btn';
      toggleBtn.className = 'mc-search-banner-btn';
      toggleBtn.addEventListener('click', () => {
        revealCurrentSearch = !revealCurrentSearch;
        applyRootClasses();
        updateSearchBanner();
      });

      banner.append(info, toggleBtn);
      container.prepend(banner);
    }

    const msgEl = document.getElementById('mc-search-banner-msg');
    const btnEl = document.getElementById('mc-search-toggle-btn');
    if (msgEl) {
      msgEl.textContent = hiddenInCurrentSearch > 0
        ? `${hiddenInCurrentSearch} vídeo(s) fora de aprendizado ocultados nesta busca.`
        : 'Mostrando vídeos compatíveis com aprendizado e canais liberados.';
    }
    if (btnEl) {
      btnEl.textContent = revealCurrentSearch ? 'Voltar a ocultar' : 'Mostrar ocultos (esta busca)';
      btnEl.hidden = hiddenInCurrentSearch === 0;
    }
  }

  async function runVideoFilter() {
    const active = isEffectivelyEnabled(currentState);
    const pageType = getPageType();

    if (!active || !currentState.options.filterLearningOnly || pageType === 'home') {
      document.querySelectorAll('.mc-filtered-video').forEach((el) => {
        el.classList.remove('mc-filtered-video');
      });
      hiddenInCurrentSearch = 0;
      removeSearchBanner();
      return;
    }

    // Filtra resultados de busca, inscrições e recomendações laterais (quando visíveis)
    const cards = Array.from(document.querySelectorAll(VIDEO_CARD_SELECTOR));
    const BATCH_SIZE = 20;
    let newlyBlockedShorts = 0;
    let newlyFilteredVideos = 0;
    let totalHidden = 0;

    for (let i = 0; i < cards.length; i += BATCH_SIZE) {
      const batch = cards.slice(i, i + BATCH_SIZE);
      await new Promise((resolve) => {
        requestAnimationFrame(() => {
          batch.forEach((card) => {
            const data = extractCardData(card);
            if (!data.title && !data.isShort) return;

            const verdict = evaluateVideo(data, currentState);
            if (verdict.allowed) {
              card.classList.remove('mc-filtered-video');
              delete card.dataset.mcFilterReason;
            } else {
              card.classList.add('mc-filtered-video');
              card.dataset.mcFilterReason = verdict.reason;
              totalHidden += 1;

              if (!countedNodes.has(card)) {
                countedNodes.add(card);
                if (verdict.reason === 'short') {
                  newlyBlockedShorts += 1;
                } else {
                  newlyFilteredVideos += 1;
                }
              }
            }
          });
          resolve();
        });
      });

      if (globalThis.scheduler?.yield) {
        await globalThis.scheduler.yield();
      }
    }

    hiddenInCurrentSearch = totalHidden;
    if (newlyBlockedShorts > 0) incrementStat('shortsBlocked', newlyBlockedShorts);
    if (newlyFilteredVideos > 0) incrementStat('videosFiltered', newlyFilteredVideos);
    updateSearchBanner();
  }

  let filterTimer = null;

  function scheduleFilter(delayMs = 220) {
    if (filterScheduled || document.hidden) return;
    filterScheduled = true;
    filterTimer = setTimeout(() => {
      filterTimer = null;
      requestAnimationFrame(async () => {
        filterScheduled = false;
        if (document.hidden) return;
        await runVideoFilter();
        injectAllowChannelButton();
        disableAutoplayIfNeeded();
      });
    }, delayMs);
  }

  function disableAutoplayIfNeeded() {
    if (!isEffectivelyEnabled(currentState) || !currentState.options.hideEndscreen) return;
    if (getPageType() !== 'watch') return;

    const autoplayBtn = document.querySelector('.ytp-autonav-toggle-button[aria-checked="true"]');
    if (autoplayBtn && !autoplayBtn.dataset.mcDisabled) {
      autoplayBtn.dataset.mcDisabled = '1';
      autoplayBtn.click();
    }
  }

  function getWatchChannelName() {
    const el = document.querySelector(
      'ytd-watch-metadata ytd-channel-name a, ytd-video-owner-renderer ytd-channel-name a, #upload-info #channel-name a'
    );
    return (el?.textContent || '').trim();
  }

  function injectAllowChannelButton() {
    const existing = document.getElementById('mc-allow-channel-btn');
    if (!isEffectivelyEnabled(currentState) || getPageType() !== 'watch') {
      if (existing) existing.remove();
      return;
    }

    const ownerRow = document.querySelector('ytd-watch-metadata #owner, ytd-video-owner-renderer');
    const channelName = getWatchChannelName();
    if (!ownerRow || !channelName) return;

    const normChannel = normalizeText(channelName);
    const isAllowed = currentState.allowedChannels.some((entry) => normalizeText(entry) === normChannel);

    let btn = existing;
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'mc-allow-channel-btn';
      btn.type = 'button';
      btn.addEventListener('click', async () => {
        const nameNow = getWatchChannelName();
        if (!nameNow) return;
        const normNow = normalizeText(nameNow);
        const alreadyAllowed = currentState.allowedChannels.some((entry) => normalizeText(entry) === normNow);

        try {
          const response = await chrome.runtime.sendMessage({
            type: alreadyAllowed ? 'REMOVE_LIST_ITEM' : 'ADD_LIST_ITEM',
            listName: 'allowedChannels',
            value: nameNow
          });
          if (response?.ok && response.state) {
            currentState = mergeWithDefaults(response.state);
            injectAllowChannelButton();
          }
        } catch {
          // Ignora se extensão recarregou
        }
      });
      ownerRow.appendChild(btn);
    }

    btn.classList.toggle('mc-is-allowed', isAllowed);
    btn.textContent = isAllowed ? '✓ Canal liberado' : '+ Liberar canal';
    btn.title = isAllowed
      ? `Remover "${channelName}" dos canais liberados no Modo Caverna`
      : `Liberar sempre os vídeos do canal "${channelName}" no Modo Caverna`;
  }

  function handleRouteChange() {
    revealCurrentSearch = false;
    hiddenInCurrentSearch = 0;

    if (redirectShortsIfNeeded()) return;

    applyRootClasses();
    renderHomePanel();
    scheduleFilter();
  }

  function syncObserverState() {
    const active = isEffectivelyEnabled(currentState);
    if (!active) {
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      if (filterTimer) {
        clearTimeout(filterTimer);
        filterTimer = null;
        filterScheduled = false;
      }
      return;
    }
    startObserver();
  }

  function applyState(newState) {
    currentState = mergeWithDefaults(newState);
    if (redirectShortsIfNeeded()) return;
    applyRootClasses();
    renderHomePanel();
    syncObserverState();
    scheduleFilter(60);
  }

  function startObserver() {
    const target = document.body || document.documentElement;
    if (observer || !target || !isEffectivelyEnabled(currentState)) return;
    observer = new MutationObserver((mutations) => {
      if (document.hidden) return;
      if (location.href !== lastUrl) {
        lastUrl = location.href;
        handleRouteChange();
        return;
      }
      if (!isEffectivelyEnabled(currentState)) {
        syncObserverState();
        return;
      }
      let hasAddedNodes = false;
      for (const m of mutations) {
        if (m.addedNodes && m.addedNodes.length > 0) {
          hasAddedNodes = true;
          break;
        }
      }
      if (!hasAddedNodes) return;
      if (getPageType() === 'home' && currentState.options.replaceHome && !document.getElementById('mc-home-panel')) {
        renderHomePanel();
      }
      scheduleFilter();
    });

    observer.observe(target, {
      childList: true,
      subtree: true
    });
  }

  async function init() {
    try {
      const stored = await chrome.storage.local.get(STORAGE_KEY);
      applyState(stored[STORAGE_KEY]);
    } catch {
      applyState(null);
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        renderHomePanel();
        scheduleFilter();
      }, { once: true });
    }

    window.addEventListener('yt-navigate-finish', () => {
      lastUrl = location.href;
      handleRouteChange();
    });

    window.addEventListener('popstate', () => {
      lastUrl = location.href;
      handleRouteChange();
    });

    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName === 'local' && changes[STORAGE_KEY]) {
        applyState(changes[STORAGE_KEY].newValue);
      }
    });

    chrome.runtime.onMessage.addListener((message) => {
      if (message?.type === 'STATE_UPDATED' && message.state) {
        applyState(message.state);
      }
    });

    startObserver();
  }

  init();
})();
