(() => {
  'use strict';

  const STORAGE_KEY = 'modoCavernaState';

  function getTodayKey() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function normalizeText(value) {
    if (!value) return '';
    return String(value)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function createDefaultState() {
    return {
      enabled: false,
      endsAt: null,
      presetLabel: '',
      options: {
        blockShorts: true,
        replaceHome: true,
        filterLearningOnly: true,
        hideSidebar: true,
        hideComments: true,
        hideEndscreen: true,
        hideNotifications: true,
        hideShortVideos: false,
        blockDistractionSites: true
      },
      allowedChannels: [
        'curso em video',
        'fabio akita',
        'filipe deschamps',
        'estrategia concursos',
        'gran cursos online',
        'direcao concursos',
        'boson treinamentos',
        'codigo fonte tv',
        'rocketseat',
        'ciencia todo dia',
        'manual do mundo',
        'professor noslen',
        'matematica rio',
        'khan academy',
        'universo programado',
        'diolinux'
      ],
      learningKeywords: [
        // TCE-GO / Concursos / TI
        'tce',
        'fcc',
        'concurso',
        'questoes',
        'simulado',
        'banca',
        'edital',
        'estudo de caso',
        'discursiva',
        'banco de dados',
        'sql',
        'postgresql',
        'mysql',
        'modelagem',
        'normalizacao',
        'nosql',
        'engenharia de software',
        'uml',
        'scrum',
        'kanban',
        'devops',
        'arquitetura',
        'clean code',
        'design patterns',
        'algoritmo',
        'estrutura de dados',
        'programacao',
        'desenvolvimento',
        'python',
        'java',
        'javascript',
        'typescript',
        'react',
        'node',
        'linux',
        'redes',
        'tcp',
        'http',
        'dns',
        'seguranca da informacao',
        'criptografia',
        'owasp',
        'lgpd',
        'cloud',
        'aws',
        'azure',
        'docker',
        'kubernetes',
        'inteligencia artificial',
        'machine learning',
        'governanca',
        'cobit',
        'itil',
        'pmbok',
        // Gerais da prova
        'portugues',
        'gramatica',
        'interpretacao de texto',
        'crase',
        'concordancia',
        'regencia',
        'raciocinio logico',
        'rlm',
        'matematica',
        'probabilidade',
        'estatistica',
        'legislacao',
        'direito administrativo',
        'direito constitucional',
        'controle externo',
        'administracao publica',
        'licitacao',
        'lei 14.133',
        'lrf',
        'afo',
        // Aprendizado geral
        'aula',
        'videoaula',
        'curso',
        'tutorial',
        'explicacao',
        'explicado',
        'resumo',
        'revisao',
        'como funciona',
        'documentario',
        'palestra',
        'workshop',
        'bootcamp',
        'guia completo',
        'do zero',
        'fundamentos',
        'teoria',
        'pratica',
        'ciencia',
        'fisica',
        'historia',
        'filosofia',
        'economia',
        'financas',
        'ingles',
        'devocional',
        'estudo biblico',
        'teologia',
        'aprenda',
        'aprendizado',
        'estudo'
      ],
      blockedKeywords: [
        'react',
        'reagindo',
        'cortes',
        'corte de',
        'fofoca',
        'treta',
        'polemica',
        'exposed',
        'trollagem',
        'pegadinha',
        'prank',
        'meme',
        'shitpost',
        'gameplay',
        'jogando',
        'vlog',
        'unboxing',
        'tier list',
        'desafio',
        'challenge',
        '#shorts',
        'melhores momentos',
        'gols',
        'futebol',
        'bbb',
        'reality',
        'stand up',
        'humor',
        'comedia',
        'asmr',
        'highlights',
        'edit',
        'podcast'
      ],
      studyShortcuts: [
        { label: 'Banco de Dados & SQL (FCC)', query: 'banco de dados sql questoes fcc aula' },
        { label: 'Engenharia de Software', query: 'engenharia de software uml scrum questoes fcc' },
        { label: 'Redes & Segurança', query: 'redes de computadores seguranca da informacao aula fcc' },
        { label: 'Português FCC', query: 'portugues fcc questoes comentadas aula' },
        { label: 'Raciocínio Lógico (RLM)', query: 'raciocinio logico matematico fcc questoes aula' },
        { label: 'Controle Externo / TCE', query: 'controle externo tribunal de contas direito administrativo aula' },
        { label: 'Linux & Cloud / DevOps', query: 'linux redes docker cloud fundamentos aula' },
        { label: 'Algoritmos & Estruturas', query: 'estrutura de dados algoritmos programacao aula' }
      ],
      stats: {
        date: getTodayKey(),
        shortsBlocked: 0,
        videosFiltered: 0,
        sitesBlocked: 0
      }
    };
  }

  function mergeWithDefaults(raw) {
    const defaults = createDefaultState();
    if (!raw || typeof raw !== 'object') return defaults;

    const today = getTodayKey();
    const rawStats = raw.stats && typeof raw.stats === 'object' ? raw.stats : {};
    const stats = rawStats.date === today
      ? {
          date: today,
          shortsBlocked: Number(rawStats.shortsBlocked) || 0,
          videosFiltered: Number(rawStats.videosFiltered) || 0,
          sitesBlocked: Number(rawStats.sitesBlocked) || 0
        }
      : { date: today, shortsBlocked: 0, videosFiltered: 0, sitesBlocked: 0 };

    return {
      enabled: Boolean(raw.enabled),
      endsAt: typeof raw.endsAt === 'number' && Number.isFinite(raw.endsAt) ? raw.endsAt : null,
      presetLabel: typeof raw.presetLabel === 'string' ? raw.presetLabel : '',
      options: {
        ...defaults.options,
        ...(raw.options && typeof raw.options === 'object' ? raw.options : {})
      },
      allowedChannels: Array.isArray(raw.allowedChannels) ? raw.allowedChannels : defaults.allowedChannels,
      learningKeywords: Array.isArray(raw.learningKeywords) ? raw.learningKeywords : defaults.learningKeywords,
      blockedKeywords: Array.isArray(raw.blockedKeywords) ? raw.blockedKeywords : defaults.blockedKeywords,
      studyShortcuts: Array.isArray(raw.studyShortcuts) && raw.studyShortcuts.length > 0
        ? raw.studyShortcuts
        : defaults.studyShortcuts,
      stats
    };
  }

  function matchesKeyword(haystack, keyword) {
    const normKeyword = normalizeText(keyword);
    if (!normKeyword) return false;
    // Palavras muito curtas (<= 3 chars, ex: "sql", "tce", "fcc", "rlm", "ia") exigem fronteira de palavra
    if (normKeyword.length <= 3 && /^[a-z0-9]+$/.test(normKeyword)) {
      const escaped = normKeyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`).test(haystack);
    }
    return haystack.includes(normKeyword);
  }

  function parseDurationSeconds(text) {
    if (!text) return null;
    const clean = String(text).trim();
    if (!/^\d{1,2}(:\d{2}){1,2}$/.test(clean)) return null;
    const parts = clean.split(':').map(Number);
    if (parts.some((n) => Number.isNaN(n))) return null;
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    return null;
  }

  function evaluateVideo({ title, channel, durationText, isShort }, state) {
    if (isShort && state.options.blockShorts) {
      return { allowed: false, reason: 'short' };
    }

    const normChannel = normalizeText(channel);
    const normTitle = normalizeText(title);

    // Canais explicitamente liberados passam sempre (exceto Shorts se blockShorts estiver ligado)
    if (normChannel) {
      const isAllowedChannel = state.allowedChannels.some((entry) => {
        const normEntry = normalizeText(entry);
        return normEntry && (normChannel === normEntry || normChannel.includes(normEntry));
      });
      if (isAllowedChannel) {
        return { allowed: true, reason: 'channel' };
      }
    }

    if (!state.options.filterLearningOnly) {
      return { allowed: true, reason: 'filter_off' };
    }

    if (state.options.hideShortVideos) {
      const seconds = parseDurationSeconds(durationText);
      if (seconds !== null && seconds < 120) {
        return { allowed: false, reason: 'too_short' };
      }
    }

    // Lista negra anti-isca (títulos de entretenimento barato)
    const isBlockedTopic = state.blockedKeywords.some((kw) => matchesKeyword(normTitle, kw));
    if (isBlockedTopic) {
      return { allowed: false, reason: 'blocked_keyword' };
    }

    const combined = `${normTitle} ${normChannel}`.trim();
    const isLearning = state.learningKeywords.some((kw) => matchesKeyword(combined, kw));
    if (isLearning) {
      return { allowed: true, reason: 'learning_keyword' };
    }

    return { allowed: false, reason: 'not_learning' };
  }

  globalThis.MODO_CAVERNA = {
    STORAGE_KEY,
    getTodayKey,
    normalizeText,
    createDefaultState,
    mergeWithDefaults,
    matchesKeyword,
    parseDurationSeconds,
    evaluateVideo
  };
})();
