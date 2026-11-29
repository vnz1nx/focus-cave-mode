(() => {
  'use strict';

  const { mergeWithDefaults } = globalThis.MODO_CAVERNA;

  let state = mergeWithDefaults(null);
  let countdownInterval = null;

  const statusPill = document.getElementById('status-pill');
  const timerBanner = document.getElementById('timer-banner');
  const timerLabel = document.getElementById('timer-label');
  const timerCountdown = document.getElementById('timer-countdown');
  const toggleMainBtn = document.getElementById('toggle-main-btn');
  const statShorts = document.getElementById('stat-shorts');
  const statVideos = document.getElementById('stat-videos');
  const statSites = document.getElementById('stat-sites');
  const resetDefaultsBtn = document.getElementById('reset-defaults-btn');

  async function sendMessage(payload) {
    try {
      const response = await chrome.runtime.sendMessage(payload);
      if (response?.ok && response.state) {
        state = mergeWithDefaults(response.state);
        render();
      }
      return response;
    } catch (err) {
      console.error('[Modo Caverna] Erro na comunicação com service worker:', err);
      return null;
    }
  }

  function formatCountdown(endsAt) {
    const diff = endsAt - Date.now();
    if (diff <= 0) return '00:00';
    const totalSec = Math.ceil(diff / 1000);
    const hours = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (hours > 0) {
      return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function updateCountdown() {
    if (!state.enabled || !state.endsAt) {
      timerBanner.hidden = true;
      return;
    }

    if (Date.now() >= state.endsAt) {
      sendMessage({ type: 'GET_STATE' });
      return;
    }

    timerBanner.hidden = false;
    timerLabel.textContent = state.presetLabel ? `Bloco: ${state.presetLabel}` : 'Temporizador ativo';
    timerCountdown.textContent = formatCountdown(state.endsAt);
  }

  function renderChips(listName) {
    const container = document.getElementById(`chips-${listName}`);
    if (!container) return;
    container.textContent = '';

    const items = state[listName] || [];
    items.forEach((item) => {
      const chip = document.createElement('span');
      chip.className = 'chip';

      const text = document.createElement('span');
      text.textContent = item;

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'chip-remove';
      removeBtn.textContent = '×';
      removeBtn.setAttribute('aria-label', `Remover ${item}`);
      removeBtn.addEventListener('click', () => {
        sendMessage({ type: 'REMOVE_LIST_ITEM', listName, value: item });
      });

      chip.append(text, removeBtn);
      container.appendChild(chip);
    });
  }

  function render() {
    statusPill.textContent = state.enabled ? 'Ativo' : 'Desligado';
    statusPill.classList.toggle('is-on', state.enabled);

    toggleMainBtn.textContent = state.enabled ? 'Desativar Modo Caverna' : 'Ativar Modo Caverna';
    toggleMainBtn.classList.toggle('is-active', state.enabled);

    statShorts.textContent = String(state.stats.shortsBlocked || 0);
    statVideos.textContent = String(state.stats.videosFiltered || 0);
    statSites.textContent = String(state.stats.sitesBlocked || 0);

    document.querySelectorAll('input.mc-switch[data-option]').forEach((input) => {
      const key = input.dataset.option;
      input.checked = Boolean(state.options[key]);
    });

    renderChips('allowedChannels');
    renderChips('learningKeywords');
    renderChips('blockedKeywords');

    updateCountdown();
  }

  function bindTabs() {
    const tabButtons = document.querySelectorAll('.tab-btn');
    tabButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        tabButtons.forEach((b) => {
          const selected = b === btn;
          b.classList.toggle('is-active', selected);
          b.setAttribute('aria-selected', String(selected));
          const panelId = b.getAttribute('aria-controls');
          const panel = panelId ? document.getElementById(panelId) : null;
          if (panel) panel.hidden = !selected;
        });
      });
    });
  }

  function bindControls() {
    toggleMainBtn.addEventListener('click', () => {
      sendMessage({
        type: 'SET_ENABLED',
        enabled: !state.enabled,
        durationMinutes: 0,
        presetLabel: 'Sem limite'
      });
    });

    document.querySelectorAll('.preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const minutes = Number(btn.dataset.minutes) || 0;
        const label = btn.dataset.label || '';
        sendMessage({
          type: 'SET_ENABLED',
          enabled: true,
          durationMinutes: minutes,
          presetLabel: label
        });
      });
    });

    document.querySelectorAll('input.mc-switch[data-option]').forEach((input) => {
      input.addEventListener('change', () => {
        const key = input.dataset.option;
        sendMessage({
          type: 'UPDATE_OPTIONS',
          options: { [key]: input.checked }
        });
      });
    });

    document.querySelectorAll('.add-form[data-list]').forEach((form) => {
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        const listName = form.dataset.list;
        const input = form.querySelector('.add-input');
        if (!input) return;
        const value = input.value.trim();
        if (!value) return;
        input.value = '';
        sendMessage({ type: 'ADD_LIST_ITEM', listName, value });
      });
    });

    resetDefaultsBtn.addEventListener('click', () => {
      sendMessage({ type: 'RESET_DEFAULTS' });
    });
  }

  async function init() {
    bindTabs();
    bindControls();
    await sendMessage({ type: 'GET_STATE' });

    if (countdownInterval) clearInterval(countdownInterval);
    countdownInterval = setInterval(updateCountdown, 1000);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
