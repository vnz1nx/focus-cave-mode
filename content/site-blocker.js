(() => {
  'use strict';

  const { STORAGE_KEY, mergeWithDefaults } = globalThis.MODO_CAVERNA;

  let currentState = mergeWithDefaults(null);
  let countedVisit = false;
  let timerInterval = null;
  const OVERLAY_ID = 'mc-site-blocker-host';

  function isEffectivelyBlocked(state) {
    if (!state.enabled) return false;
    if (!state.options.blockDistractionSites) return false;
    if (state.endsAt && Date.now() >= state.endsAt) return false;
    return true;
  }

  function formatRemaining(endsAt) {
    if (!endsAt) return 'Sem limite (até desligar)';
    const diff = endsAt - Date.now();
    if (diff <= 0) return 'Encerrando...';
    const totalSec = Math.ceil(diff / 1000);
    const hours = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (hours > 0) return `${hours}h ${String(mins).padStart(2, '0')}m`;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function pauseAllMedia() {
    document.querySelectorAll('video, audio').forEach((media) => {
      try {
        media.pause();
        media.muted = true;
      } catch {
        // Ignora elementos protegidos
      }
    });
  }

  function removeOverlay() {
    const existing = document.getElementById(OVERLAY_ID);
    if (existing) existing.remove();
    if (document.documentElement) {
      document.documentElement.style.overflow = '';
    }
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  function renderOverlay() {
    if (!isEffectivelyBlocked(currentState)) {
      removeOverlay();
      return;
    }

    pauseAllMedia();

    if (!countedVisit) {
      countedVisit = true;
      try {
        chrome.runtime.sendMessage({ type: 'INCREMENT_STAT', key: 'sitesBlocked', amount: 1 }, () => {
          void chrome.runtime.lastError;
        });
      } catch {
        // Ignora erro se contexto foi invalidado
      }
    }

    if (document.documentElement) {
      document.documentElement.style.overflow = 'hidden';
    }

    let host = document.getElementById(OVERLAY_ID);
    if (!host) {
      host = document.createElement('div');
      host.id = OVERLAY_ID;
      host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:block;';
      const shadow = host.attachShadow({ mode: 'open' });

      const style = document.createElement('style');
      style.textContent = `
        :host { all: initial; }
        .backdrop {
          position: fixed;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
          background: radial-gradient(circle at top, #181f2b 0%, #0b0e14 70%);
          color: #f3f4f6;
          font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        }
        .card {
          width: 100%;
          max-width: 480px;
          padding: 32px 28px;
          border-radius: 18px;
          background: #121720;
          border: 1px solid #263042;
          box-shadow: 0 24px 64px rgba(0, 0, 0, 0.55);
          text-align: center;
        }
        .pill {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 5px 12px;
          border-radius: 999px;
          background: rgba(245, 158, 11, 0.14);
          border: 1px solid rgba(245, 158, 11, 0.35);
          color: #fbbf24;
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 0.05em;
          text-transform: uppercase;
          margin-bottom: 18px;
        }
        h1 {
          margin: 0 0 10px;
          font-size: 24px;
          line-height: 1.25;
          color: #f9fafb;
        }
        p {
          margin: 0 0 20px;
          font-size: 14px;
          line-height: 1.55;
          color: #9ca3af;
        }
        .timer {
          display: inline-block;
          margin-bottom: 24px;
          padding: 8px 16px;
          border-radius: 10px;
          background: #0b0e14;
          border: 1px solid #252e3f;
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          font-size: 15px;
          color: #4ade80;
        }
        .actions {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        a.primary {
          display: inline-block;
          padding: 12px 18px;
          border-radius: 10px;
          background: #d97706;
          color: #ffffff;
          font-size: 14px;
          font-weight: 600;
          text-decoration: none;
        }
        a.primary:hover {
          background: #b45309;
        }
        .note {
          margin-top: 16px;
          font-size: 12px;
          color: #6b7280;
        }
      `;

      const backdrop = document.createElement('div');
      backdrop.className = 'backdrop';

      const card = document.createElement('div');
      card.className = 'card';

      const pill = document.createElement('div');
      pill.className = 'pill';
      pill.textContent = 'Modo Caverna ativo';

      const heading = document.createElement('h1');
      heading.textContent = `${location.hostname.replace(/^www\./, '')} bloqueado agora`;

      const desc = document.createElement('p');
      desc.textContent = 'Dopamina barata cortada para proteger seu foco. Volte para o estudo ou abra uma aula no YouTube filtrado.';

      const timer = document.createElement('div');
      timer.className = 'timer';
      timer.id = 'mc-blocker-timer';

      const actions = document.createElement('div');
      actions.className = 'actions';

      const ytLink = document.createElement('a');
      ytLink.className = 'primary';
      ytLink.href = 'https://www.youtube.com/';
      ytLink.textContent = 'Ir para o YouTube (Modo Estudo)';

      actions.appendChild(ytLink);

      const note = document.createElement('div');
      note.className = 'note';
      note.textContent = 'Para liberar, desative o Modo Caverna no ícone da extensão.';

      card.append(pill, heading, desc, timer, actions, note);
      backdrop.appendChild(card);
      shadow.append(style, backdrop);

      (document.documentElement || document.body).appendChild(host);
    }

    const updateTimerText = () => {
      if (!isEffectivelyBlocked(currentState)) {
        removeOverlay();
        return;
      }
      pauseAllMedia();
      const timerEl = host.shadowRoot?.getElementById('mc-blocker-timer');
      if (timerEl) {
        timerEl.textContent = `Tempo restante: ${formatRemaining(currentState.endsAt)}`;
      }
    };

    updateTimerText();
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(updateTimerText, 1000);
  }

  function applyState(newState) {
    currentState = mergeWithDefaults(newState);
    renderOverlay();
  }

  async function init() {
    try {
      const stored = await chrome.storage.local.get(STORAGE_KEY);
      applyState(stored[STORAGE_KEY]);
    } catch {
      applyState(null);
    }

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
  }

  init();
})();
