'use strict';

importScripts('../shared/defaults.js');

const { STORAGE_KEY, createDefaultState, mergeWithDefaults, normalizeText } = globalThis.MODO_CAVERNA;
const ALARM_EXPIRE = 'modo-caverna-expire';
const ALARM_TICK = 'modo-caverna-tick';

async function readState() {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  const state = mergeWithDefaults(result[STORAGE_KEY]);

  // Verifica se o temporizador já expirou enquanto o SW estava suspenso
  if (state.enabled && state.endsAt && Date.now() >= state.endsAt) {
    state.enabled = false;
    state.endsAt = null;
    state.presetLabel = '';
    await chrome.storage.local.set({ [STORAGE_KEY]: state });
    await clearTimerAlarms();
  }

  return state;
}

async function writeState(state) {
  await chrome.storage.local.set({ [STORAGE_KEY]: state });
  await syncBadge(state);
  return state;
}

async function clearTimerAlarms() {
  await chrome.alarms.clear(ALARM_EXPIRE);
  await chrome.alarms.clear(ALARM_TICK);
}

async function scheduleTimerAlarms(endsAt) {
  await clearTimerAlarms();
  if (!endsAt) return;

  const now = Date.now();
  if (endsAt <= now) return;

  await chrome.alarms.create(ALARM_EXPIRE, { when: endsAt });
  // Atualiza badge minuto a minuto enquanto houver timer ativo
  await chrome.alarms.create(ALARM_TICK, { periodInMinutes: 1 });
}

function formatBadgeRemaining(ms) {
  const totalMinutes = Math.ceil(ms / 60000);
  if (totalMinutes <= 0) return '';
  if (totalMinutes >= 60) {
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    return mins > 0 ? `${hours}h${String(mins).padStart(2, '0')}` : `${hours}h`;
  }
  return `${totalMinutes}m`;
}

async function syncBadge(state) {
  try {
    if (!state.enabled) {
      await chrome.action.setBadgeText({ text: '' });
      return;
    }

    if (state.endsAt) {
      const remaining = state.endsAt - Date.now();
      if (remaining > 0) {
        await chrome.action.setBadgeText({ text: formatBadgeRemaining(remaining) });
        await chrome.action.setBadgeBackgroundColor({ color: '#15803d' });
        await chrome.action.setBadgeTextColor({ color: '#ffffff' });
        return;
      }
    }

    await chrome.action.setBadgeText({ text: 'ON' });
    await chrome.action.setBadgeBackgroundColor({ color: '#c2410c' });
    await chrome.action.setBadgeTextColor({ color: '#ffffff' });
  } catch (err) {
    console.warn('[Modo Caverna] Falha ao atualizar badge:', err);
  }
}

async function broadcastState(state) {
  try {
    const tabs = await chrome.tabs.query({
      url: [
        '*://www.youtube.com/*',
        '*://youtube.com/*',
        '*://m.youtube.com/*',
        '*://*.instagram.com/*',
        '*://*.tiktok.com/*',
        '*://*.x.com/*',
        '*://*.twitter.com/*',
        '*://*.twitch.tv/*'
      ]
    });

    await Promise.all(
      tabs.map(async (tab) => {
        if (!tab.id) return;
        try {
          await chrome.tabs.sendMessage(tab.id, { type: 'STATE_UPDATED', state });
        } catch {
          // Aba pode ainda estar carregando ou sem content script ativo
        }
      })
    );
  } catch (err) {
    console.warn('[Modo Caverna] Falha ao notificar abas:', err);
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  try {
    const state = await readState();
    await writeState(state);
    if (state.enabled && state.endsAt) {
      await scheduleTimerAlarms(state.endsAt);
    }
  } catch (err) {
    console.error('[Modo Caverna] Erro na inicialização:', err);
  }
});

chrome.runtime.onStartup.addListener(async () => {
  try {
    const state = await readState();
    await syncBadge(state);
    if (state.enabled && state.endsAt) {
      await scheduleTimerAlarms(state.endsAt);
    }
  } catch (err) {
    console.error('[Modo Caverna] Erro no startup:', err);
  }
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  try {
    const state = await readState();
    if (alarm.name === ALARM_EXPIRE) {
      state.enabled = false;
      state.endsAt = null;
      state.presetLabel = '';
      await clearTimerAlarms();
      await writeState(state);
      await broadcastState(state);
      return;
    }

    if (alarm.name === ALARM_TICK) {
      if (!state.enabled || !state.endsAt) {
        await clearTimerAlarms();
      }
      await syncBadge(state);
    }
  } catch (err) {
    console.error('[Modo Caverna] Erro no alarme:', err);
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    try {
      const state = await readState();

      switch (message?.type) {
        case 'GET_STATE': {
          await syncBadge(state);
          sendResponse({ ok: true, state });
          return;
        }

        case 'SET_ENABLED': {
          const enabled = Boolean(message.enabled);
          const durationMinutes = Number(message.durationMinutes) || 0;
          state.enabled = enabled;

          if (enabled && durationMinutes > 0) {
            state.endsAt = Date.now() + durationMinutes * 60 * 1000;
            state.presetLabel = String(message.presetLabel || `${durationMinutes} min`);
            await scheduleTimerAlarms(state.endsAt);
          } else {
            state.endsAt = null;
            state.presetLabel = enabled ? 'Sem limite' : '';
            await clearTimerAlarms();
          }

          await writeState(state);
          await broadcastState(state);
          sendResponse({ ok: true, state });
          return;
        }

        case 'UPDATE_OPTIONS': {
          if (message.options && typeof message.options === 'object') {
            state.options = { ...state.options, ...message.options };
            await writeState(state);
            await broadcastState(state);
          }
          sendResponse({ ok: true, state });
          return;
        }

        case 'ADD_LIST_ITEM': {
          const { listName, value } = message;
          const allowedLists = ['allowedChannels', 'learningKeywords', 'blockedKeywords'];
          if (!allowedLists.includes(listName)) {
            sendResponse({ ok: false, error: 'Lista inválida' });
            return;
          }

          const clean = normalizeText(value);
          if (clean && !state[listName].some((item) => normalizeText(item) === clean)) {
            state[listName] = [clean, ...state[listName]];
            await writeState(state);
            await broadcastState(state);
          }
          sendResponse({ ok: true, state });
          return;
        }

        case 'REMOVE_LIST_ITEM': {
          const { listName, value } = message;
          const allowedLists = ['allowedChannels', 'learningKeywords', 'blockedKeywords'];
          if (!allowedLists.includes(listName)) {
            sendResponse({ ok: false, error: 'Lista inválida' });
            return;
          }

          const clean = normalizeText(value);
          state[listName] = state[listName].filter((item) => normalizeText(item) !== clean);
          await writeState(state);
          await broadcastState(state);
          sendResponse({ ok: true, state });
          return;
        }

        case 'INCREMENT_STAT': {
          const key = message.key;
          const amount = Math.max(1, Number(message.amount) || 1);
          if (key === 'shortsBlocked' || key === 'videosFiltered' || key === 'sitesBlocked') {
            state.stats[key] = (Number(state.stats[key]) || 0) + amount;
            await chrome.storage.local.set({ [STORAGE_KEY]: state });
          }
          sendResponse({ ok: true, stats: state.stats });
          return;
        }

        case 'RESET_DEFAULTS': {
          const fresh = createDefaultState();
          fresh.enabled = state.enabled;
          fresh.endsAt = state.endsAt;
          fresh.presetLabel = state.presetLabel;
          fresh.stats = state.stats;
          await writeState(fresh);
          await broadcastState(fresh);
          sendResponse({ ok: true, state: fresh });
          return;
        }

        default:
          sendResponse({ ok: false, error: 'Ação desconhecida' });
      }
    } catch (err) {
      console.error('[Modo Caverna] Erro no handler de mensagem:', err);
      sendResponse({ ok: false, error: String(err) });
    }
  })();

  return true;
});
