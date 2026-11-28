/* ═══════════════════════════════════════════════════════════════════
   PORTAFOLIO — PERSONA 3 RELOAD
   Navegación de menú, transición circular y sonido.
   ═══════════════════════════════════════════════════════════════════ */
(() => {
  'use strict';

  const stage = document.getElementById('stage');
  const mainScreen = document.getElementById('screen-main');
  const aboutScreen = document.getElementById('screen-about');
  const aboutHud = aboutScreen.querySelector('.hud--about');
  const videoMain = document.getElementById('video-main');
  const videoAbout = document.getElementById('video-about');
  const menu = document.getElementById('menu');
  const items = Array.from(menu.querySelectorAll('.menu__item'));
  const commandDesc = document.querySelector('[data-command-desc]');
  const soundToggle = document.querySelector('[data-sound-toggle]');
  const soundText = soundToggle.querySelector('.sound-toggle__text');

  const motionReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const GITHUB_URL = 'https://github.com/benjanubi';
  const GITHUB_REPO = 'benjanubi/Persona3Portfolio';
  const AUDIO_EXT_RE = /\.(mp3|ogg|wav|flac|m4a|aac|opus|webm)$/i;
  const VOLUME_STORAGE_KEY = 'p3r-music-volume';
  const FALLBACK_TRACKS = [
    'Changing Seasons.mp3',
    'Color Your Night.mp3',
    'Full Moon Full Life.mp3',
    "It's Going Down Now.mp3",
    'Mass Destruction.mp3',
  ];

  let selected = 0;
  let isAbout = false;
  let transitioning = false;
  let soundOn = false;
  let wipeFrame = 0;
  let audioCtx = null;

  /* ── Utilidades ───────────────────────────────────────────────── */
  const easeInOutCubic = (p) => (
    p < 0.5
      ? 4 * p * p * p
      : 1 - Math.pow(-2 * p + 2, 3) / 2
  );

  function getMaxRadius() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const x = width * 0.5;
    const y = height * 0.52;
    const dx = Math.max(x, width - x);
    const dy = Math.max(y, height - y);
    return Math.hypot(dx, dy) + 60;
  }

  function updateDate() {
    const now = new Date();
    const day = new Intl.DateTimeFormat('es-CL', { weekday: 'short' })
      .format(now)
      .replace(/\./g, '')
      .toUpperCase();
    const date = new Intl.DateTimeFormat('es-CL', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
      .format(now)
      .replace(/\./g, '')
      .toUpperCase();

    document.querySelectorAll('[data-date-day]').forEach((el) => {
      el.textContent = day;
    });
    document.querySelectorAll('[data-date]').forEach((el) => {
      el.textContent = date;
    });
  }

  function updateAge() {
    const birthValue = document.body.dataset.birthdate;
    if (!birthValue) return;

    const birth = new Date(`${birthValue}T00:00:00`);
    if (Number.isNaN(birth.getTime())) return;

    const now = new Date();
    let age = now.getFullYear() - birth.getFullYear();
    const monthDiff = now.getMonth() - birth.getMonth();

    if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < birth.getDate())) {
      age -= 1;
    }

    document.querySelectorAll('[data-age]').forEach((el) => {
      el.textContent = String(age);
    });
  }

  function updateHash(open) {
    try {
      const base = window.location.href.split('#')[0];
      window.history.replaceState(null, '', open ? `${base}#sobre-mi` : base);
    } catch (error) {
      /* file:// puede bloquear replaceState; no es crítico. */
    }
  }

  /* ── Selección del menú ───────────────────────────────────────── */
  function select(index, options = {}) {
    const { focus = false, sound = true } = options;
    const next = (index + items.length) % items.length;
    const changed = next !== selected;
    selected = next;

    items.forEach((item, itemIndex) => {
      const active = itemIndex === next;
      item.classList.toggle('is-selected', active);
      item.setAttribute('aria-current', active ? 'true' : 'false');
      item.tabIndex = active ? 0 : -1;
    });

    if (commandDesc) {
      commandDesc.textContent = items[next].dataset.label || '';
    }

    if (focus) {
      items[next].focus({ preventScroll: true });
    }

    if (sound && changed) {
      playSfx('move');
    }
  }

  function moveSelection(delta) {
    select(selected + delta, { focus: true });
  }

  function activate(item) {
    if (!item || transitioning) return;
    if (item.getAttribute('aria-disabled') === 'true') return;

    const action = item.dataset.action;
    playSfx('confirm');

    if (action === 'about') {
      openAbout();
    } else if (action === 'github') {
      window.open(GITHUB_URL, '_blank', 'noopener,noreferrer');
    }
  }

  /* ── Transición circular ──────────────────────────────────────── */
  function animateWipe(from, to, duration, done) {
    cancelAnimationFrame(wipeFrame);
    stage.classList.add('is-wiping');

    const start = performance.now();

    const tick = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const value = from + (to - from) * easeInOutCubic(progress);
      stage.style.setProperty('--wipe-r', `${value.toFixed(2)}px`);

      if (progress < 1) {
        wipeFrame = requestAnimationFrame(tick);
      } else {
        stage.classList.remove('is-wiping');
        if (typeof done === 'function') done();
      }
    };

    wipeFrame = requestAnimationFrame(tick);
  }

  function openAbout() {
    if (isAbout || transitioning) return;

    isAbout = true;
    transitioning = true;

    stage.classList.remove('is-closing');
    stage.classList.add('is-about', 'is-opening');
    stage.style.setProperty('--wipe-r', '0px');

    aboutScreen.removeAttribute('inert');
    aboutScreen.setAttribute('aria-hidden', 'false');
    aboutScreen.focus({ preventScroll: true });

    mainScreen.setAttribute('aria-hidden', 'true');
    mainScreen.inert = true;

    aboutHud.scrollTop = 0;

    videoAbout.muted = !soundOn;
    videoMain.muted = true;

    if (!motionReduced || soundOn) {
      videoAbout.play().catch(() => {});
    }

    document.title = 'Sobre mí — Benjamín Valenzuela';
    updateHash(true);

    const max = getMaxRadius();

    if (motionReduced) {
      stage.style.setProperty('--wipe-r', `${max}px`);
      stage.classList.add('is-revealed');
      window.setTimeout(() => {
        stage.classList.remove('is-opening');
        transitioning = false;
        videoMain.pause();
      }, 20);
      return;
    }

    animateWipe(0, max, 820, () => {
      stage.classList.remove('is-opening');
      transitioning = false;
      videoMain.pause();
    });

    window.setTimeout(() => {
      stage.classList.add('is-revealed');
    }, 230);
  }

  function closeAbout() {
    if (!isAbout || transitioning) return;

    isAbout = false;
    transitioning = true;

    stage.classList.remove('is-revealed');
    stage.classList.add('is-closing');

    videoMain.muted = !soundOn;
    videoAbout.muted = true;

    if (!motionReduced || soundOn) {
      videoMain.play().catch(() => {});
    }

    playSfx('back');

    const finish = () => {
      stage.classList.remove('is-about', 'is-closing');
      stage.style.setProperty('--wipe-r', '0px');

      aboutScreen.setAttribute('aria-hidden', 'true');
      aboutScreen.inert = true;
      videoAbout.pause();

      mainScreen.inert = false;
      mainScreen.removeAttribute('aria-hidden');

      transitioning = false;
      document.title = 'Benjamín Valenzuela — Portafolio';
      updateHash(false);
      select(selected, { focus: true, sound: false });
    };

    if (motionReduced) {
      finish();
      return;
    }

    animateWipe(getMaxRadius(), 0, 650, finish);
  }

  function openAboutInstant() {
    isAbout = true;
    stage.classList.add('is-about', 'is-revealed');
    stage.style.setProperty('--wipe-r', `${getMaxRadius()}px`);

    aboutScreen.removeAttribute('inert');
    aboutScreen.setAttribute('aria-hidden', 'false');
    mainScreen.setAttribute('aria-hidden', 'true');
    mainScreen.inert = true;

    videoMain.pause();
    videoMain.muted = true;
    videoAbout.muted = true;

    if (!motionReduced) {
      videoAbout.play().catch(() => {});
    }

    document.title = 'Sobre mí — Benjamín Valenzuela';
  }

  function scrollAbout(direction) {
    const amount = Math.min(170, window.innerHeight * 0.22);
    aboutHud.scrollBy({
      top: direction * amount,
      behavior: motionReduced ? 'auto' : 'smooth',
    });
  }

  /* ── Sonido ───────────────────────────────────────────────────── */
  function initAudio() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;

    if (!audioCtx) {
      audioCtx = new AudioContextClass();
    }

    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }

    return audioCtx;
  }

  function playSfx(kind) {
    if (!soundOn) return;

    const ctx = initAudio();
    if (!ctx) return;

    const now = ctx.currentTime;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();

    oscillator.type = kind === 'move' ? 'sine' : 'triangle';

    const base = kind === 'move' ? 920 : kind === 'confirm' ? 620 : 420;
    oscillator.frequency.setValueAtTime(base, now);

    if (kind === 'confirm') {
      oscillator.frequency.exponentialRampToValueAtTime(base * 1.5, now + 0.08);
    } else if (kind === 'back') {
      oscillator.frequency.exponentialRampToValueAtTime(base * 0.58, now + 0.11);
    }

    const peak = kind === 'move' ? 0.022 : 0.042;
    const length = kind === 'move' ? 0.07 : 0.16;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + length);

    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(now);
    oscillator.stop(now + length + 0.02);
  }

  function setSound(enabled) {
    soundOn = enabled;

    soundToggle.classList.toggle('is-on', enabled);
    soundToggle.setAttribute('aria-pressed', String(enabled));
    soundToggle.setAttribute('aria-label', enabled ? 'Desactivar sonido' : 'Activar sonido');
    soundText.textContent = enabled ? 'Sound on' : 'Sound off';

    const activeVideo = isAbout ? videoAbout : videoMain;

    if (enabled) {
      initAudio();
      activeVideo.muted = false;
      activeVideo.play().catch(() => {});
      playSfx('confirm');
    } else {
      videoMain.muted = true;
      videoAbout.muted = true;
    }
  }

  /* ── Eventos ──────────────────────────────────────────────────── */
  items.forEach((item, index) => {
    item.addEventListener('mouseenter', () => {
      if (!isAbout && selected !== index) {
        select(index);
      }
    });

    item.addEventListener('focus', () => {
      if (!isAbout && selected !== index) {
        select(index, { sound: false });
      }
    });

    item.addEventListener('click', () => {
      activate(item);
    });
  });

  document.querySelectorAll('[data-back]').forEach((button) => {
    button.addEventListener('click', closeAbout);
  });

  soundToggle.addEventListener('click', () => {
    setSound(!soundOn);
  });

  window.addEventListener('keydown', (event) => {
    const key = event.key;
    const target = event.target;
    const typing = target instanceof HTMLElement && (
      target.isContentEditable ||
      /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)
    );

    if (typing) return;

    if (isAbout) {
      if (key === 'Backspace' || key === 'Escape') {
        event.preventDefault();
        closeAbout();
      } else if (key === 'ArrowDown' || key === 'ArrowRight') {
        event.preventDefault();
        scrollAbout(1);
      } else if (key === 'ArrowUp' || key === 'ArrowLeft') {
        event.preventDefault();
        scrollAbout(-1);
      }
      return;
    }

    if (key === 'ArrowDown' || key === 'ArrowRight') {
      event.preventDefault();
      moveSelection(1);
    } else if (key === 'ArrowUp' || key === 'ArrowLeft') {
      event.preventDefault();
      moveSelection(-1);
    } else if (key === 'Enter' || key === ' ') {
      const onOtherButton = target instanceof HTMLElement &&
        target.closest('button') &&
        !target.closest('.menu__item');

      if (onOtherButton) return;

      event.preventDefault();
      activate(items[selected]);
    } else if (key === 'Backspace') {
      event.preventDefault();
    }
  });

  window.addEventListener('hashchange', () => {
    const shouldOpen = window.location.hash === '#sobre-mi';

    if (shouldOpen && !isAbout) {
      openAbout();
    } else if (!shouldOpen && isAbout) {
      closeAbout();
    }
  });

  window.addEventListener('resize', () => {
    if (isAbout && !transitioning) {
      stage.style.setProperty('--wipe-r', `${getMaxRadius()}px`);
    }
  });

  /* ── Reproductor de música ─────────────────────────────────────── */
  function initMusicPlayer() {
    const root = document.getElementById('music-player');
    if (!root) return;

    const titleEl = root.querySelector('[data-player-title]');
    const countEl = root.querySelector('[data-player-count]');
    const currentEl = root.querySelector('[data-player-current]');
    const durationEl = root.querySelector('[data-player-duration]');
    const prevBtn = root.querySelector('[data-player-prev]');
    const toggleBtn = root.querySelector('[data-player-toggle]');
    const nextBtn = root.querySelector('[data-player-next]');
    const seekInput = root.querySelector('[data-player-seek]');
    const muteBtn = root.querySelector('[data-player-mute]');
    const volumeInput = root.querySelector('[data-player-volume]');

    const audio = new Audio();
    audio.preload = 'metadata';

    let tracks = [];
    let currentIndex = 0;
    let isSeeking = false;
    let lastVolume = 0.7;
    let consecutiveErrors = 0;

    try {
      const saved = Number(window.localStorage.getItem(VOLUME_STORAGE_KEY));
      if (Number.isFinite(saved) && saved >= 0 && saved <= 1) {
        lastVolume = saved;
      }
    } catch (error) {
      /* localStorage puede estar deshabilitado. */
    }

    audio.volume = lastVolume;
    volumeInput.value = String(lastVolume);

    function formatTime(seconds) {
      if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
      const total = Math.floor(seconds);
      const mins = Math.floor(total / 60);
      const secs = total % 60;
      return `${mins}:${String(secs).padStart(2, '0')}`;
    }

    function setRangeFill(input, ratio) {
      const clamped = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
      input.style.setProperty('--fill', `${(clamped * 100).toFixed(2)}%`);
    }

    function stripExtension(filename) {
      return filename.replace(/\.[^/.]+$/, '');
    }

    function trackFromFilename(filename, baseUrl) {
      const cleanName = filename.split('/').pop().split('?')[0].split('#')[0];
      return {
        title: stripExtension(cleanName),
        src: baseUrl
          ? new URL(encodeURIComponent(cleanName), baseUrl).href
          : `music/${encodeURIComponent(cleanName)}`,
      };
    }

    function sortAndDedupe(list) {
      const seen = new Set();
      const unique = [];

      list.forEach((track) => {
        if (!track || !track.src || seen.has(track.src)) return;
        seen.add(track.src);
        unique.push(track);
      });

      unique.sort((a, b) => a.title.localeCompare(b.title, 'es', {
        numeric: true,
        sensitivity: 'base',
      }));

      return unique;
    }

    function resolveGitHubRepo() {
      const host = window.location.hostname;
      if (host.endsWith('.github.io')) {
        const owner = host.split('.')[0];
        const parts = window.location.pathname.split('/').filter(Boolean);
        const repo = parts[0] || `${owner}.github.io`;
        return `${owner}/${repo}`;
      }
      return GITHUB_REPO;
    }

    async function discoverFromDirectory() {
      const dirUrl = new URL('music/', window.location.href);
      const response = await fetch(dirUrl.href, { cache: 'no-store' });
      if (!response.ok) return [];

      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await response.json();
        if (!Array.isArray(data)) return [];
        const list = data
          .map((entry) => (typeof entry === 'string' ? entry : entry && entry.file))
          .filter((name) => typeof name === 'string' && AUDIO_EXT_RE.test(name))
          .map((name) => trackFromFilename(name, dirUrl));
        return sortAndDedupe(list);
      }

      const html = await response.text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const links = Array.from(doc.querySelectorAll('a[href]'));
      const found = [];

      links.forEach((anchor) => {
        const rawHref = anchor.getAttribute('href');
        if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('?')) return;
        if (/^(mailto|javascript):/i.test(rawHref) || rawHref.endsWith('/')) return;

        let resolved;
        try {
          resolved = new URL(rawHref, dirUrl);
        } catch (error) {
          return;
        }

        if (resolved.origin !== window.location.origin) return;
        if (!resolved.pathname.startsWith(dirUrl.pathname)) return;

        const rawName = resolved.pathname.slice(dirUrl.pathname.length);
        if (!rawName || rawName.includes('/')) return;

        const decodedName = decodeURIComponent(rawName);
        if (!AUDIO_EXT_RE.test(decodedName)) return;

        found.push({
          title: stripExtension(decodedName),
          src: resolved.href,
        });
      });

      return sortAndDedupe(found);
    }

    async function discoverFromGitHubApi() {
      const repo = resolveGitHubRepo();
      const response = await fetch(
        `https://api.github.com/repos/${repo}/contents/music`,
        {
          cache: 'no-store',
          headers: { Accept: 'application/vnd.github+json' },
        },
      );
      if (!response.ok) return [];

      const entries = await response.json();
      if (!Array.isArray(entries)) return [];

      const dirUrl = new URL('music/', window.location.href);
      const list = entries
        .filter((entry) => entry && entry.type === 'file' && AUDIO_EXT_RE.test(entry.name))
        .map((entry) => trackFromFilename(entry.name, dirUrl));

      return sortAndDedupe(list);
    }

    async function discoverFromManifest() {
      const manifestUrl = new URL('music/tracks.json', window.location.href);
      const response = await fetch(manifestUrl.href, { cache: 'no-store' });
      if (!response.ok) return [];

      const data = await response.json();
      if (!Array.isArray(data)) return [];

      const dirUrl = new URL('music/', window.location.href);
      const list = data
        .map((entry) => (typeof entry === 'string' ? entry : entry && entry.file))
        .filter((name) => typeof name === 'string' && AUDIO_EXT_RE.test(name))
        .map((name) => trackFromFilename(name, dirUrl));

      return sortAndDedupe(list);
    }

    async function discoverTracks() {
      const strategies = [
        discoverFromDirectory,
        discoverFromGitHubApi,
        discoverFromManifest,
      ];

      for (const strategy of strategies) {
        try {
          const found = await strategy();
          if (found.length > 0) return found;
        } catch (error) {
          /* Probar la siguiente estrategia si ésta no está disponible. */
        }
      }

      return sortAndDedupe(FALLBACK_TRACKS.map((name) => trackFromFilename(name)));
    }

    function updatePlayState() {
      const playing = !audio.paused && !audio.ended;
      root.classList.toggle('is-playing', playing);
      toggleBtn.setAttribute('aria-pressed', String(playing));
      toggleBtn.setAttribute('aria-label', playing ? 'Pausar música' : 'Reproducir música');
      toggleBtn.title = playing ? 'Pausar' : 'Reproducir';
    }

    function updateVolumeUI() {
      const muted = audio.muted || audio.volume === 0;
      const effective = audio.muted ? 0 : audio.volume;
      muteBtn.classList.toggle('is-muted', muted);
      muteBtn.setAttribute('aria-pressed', String(muted));
      muteBtn.setAttribute('aria-label', muted ? 'Activar volumen' : 'Silenciar música');
      volumeInput.value = String(effective);
      setRangeFill(volumeInput, effective);
    }

    function updateCountUI() {
      const total = String(tracks.length).padStart(2, '0');
      const current = tracks.length ? String(currentIndex + 1).padStart(2, '0') : '00';
      countEl.textContent = `${current}/${total}`;
    }

    function setControlsEnabled(enabled) {
      prevBtn.disabled = !enabled || tracks.length < 2;
      toggleBtn.disabled = !enabled;
      nextBtn.disabled = !enabled || tracks.length < 2;
      seekInput.disabled = !enabled;
    }

    function loadTrack(index, autoplay = false) {
      if (!tracks.length) return;
      currentIndex = (index + tracks.length) % tracks.length;
      const track = tracks[currentIndex];

      audio.src = track.src;
      audio.load();

      titleEl.textContent = track.title;
      titleEl.title = track.title;
      updateCountUI();

      currentEl.textContent = '0:00';
      durationEl.textContent = '0:00';
      seekInput.value = '0';
      seekInput.max = '100';
      setRangeFill(seekInput, 0);

      if (autoplay) {
        audio.play().catch(() => {
          updatePlayState();
        });
      } else {
        updatePlayState();
      }
    }

    function stepTrack(delta, forcePlay = false) {
      if (!tracks.length) return;
      const shouldPlay = forcePlay || (!audio.paused && !audio.ended);
      consecutiveErrors = 0;
      loadTrack(currentIndex + delta, shouldPlay);
    }

    function syncSeekUI() {
      if (isSeeking) return;
      const duration = audio.duration;
      const current = audio.currentTime;

      currentEl.textContent = formatTime(current);
      if (Number.isFinite(duration) && duration > 0) {
        seekInput.max = String(duration);
        seekInput.value = String(current);
        setRangeFill(seekInput, current / duration);
      } else {
        seekInput.value = '0';
        setRangeFill(seekInput, 0);
      }
    }

    toggleBtn.addEventListener('click', () => {
      if (!tracks.length) return;
      if (audio.paused) {
        consecutiveErrors = 0;
        audio.play().catch(() => {
          updatePlayState();
        });
      } else {
        audio.pause();
      }
    });

    prevBtn.addEventListener('click', () => stepTrack(-1));
    nextBtn.addEventListener('click', () => stepTrack(1));

    seekInput.addEventListener('pointerdown', () => {
      isSeeking = true;
    });

    seekInput.addEventListener('input', () => {
      const targetTime = Number(seekInput.value);
      const max = Number(seekInput.max) || 0;
      currentEl.textContent = formatTime(targetTime);
      setRangeFill(seekInput, max > 0 ? targetTime / max : 0);

      if (!isSeeking && Number.isFinite(audio.duration) && audio.duration > 0) {
        audio.currentTime = targetTime;
      }
    });

    const commitSeek = () => {
      if (!isSeeking) return;
      isSeeking = false;
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        audio.currentTime = Number(seekInput.value);
      }
    };

    seekInput.addEventListener('change', commitSeek);
    window.addEventListener('pointerup', commitSeek);
    window.addEventListener('pointercancel', commitSeek);

    volumeInput.addEventListener('input', () => {
      const value = Math.max(0, Math.min(1, Number(volumeInput.value)));
      audio.volume = value;
      audio.muted = value === 0;
      if (value > 0) {
        lastVolume = value;
        try {
          window.localStorage.setItem(VOLUME_STORAGE_KEY, String(value));
        } catch (error) {
          /* Ignorar si localStorage no está disponible. */
        }
      }
      updateVolumeUI();
    });

    muteBtn.addEventListener('click', () => {
      if (audio.muted || audio.volume === 0) {
        audio.muted = false;
        audio.volume = lastVolume > 0 ? lastVolume : 0.7;
      } else {
        lastVolume = audio.volume;
        audio.muted = true;
      }
      updateVolumeUI();
    });

    audio.addEventListener('play', updatePlayState);
    audio.addEventListener('pause', updatePlayState);
    audio.addEventListener('timeupdate', syncSeekUI);
    audio.addEventListener('loadedmetadata', () => {
      durationEl.textContent = formatTime(audio.duration);
      syncSeekUI();
      consecutiveErrors = 0;
    });
    audio.addEventListener('durationchange', () => {
      durationEl.textContent = formatTime(audio.duration);
    });
    audio.addEventListener('ended', () => {
      stepTrack(1, true);
    });
    audio.addEventListener('error', () => {
      consecutiveErrors += 1;
      if (tracks.length > 1 && consecutiveErrors < tracks.length) {
        const wasPlaying = !audio.paused;
        loadTrack(currentIndex + 1, wasPlaying);
      } else {
        updatePlayState();
      }
    });

    updateVolumeUI();
    setControlsEnabled(false);

    discoverTracks().then((found) => {
      tracks = found;
      if (!tracks.length) {
        titleEl.textContent = 'Sin canciones en music/';
        titleEl.title = 'Sin canciones en music/';
        updateCountUI();
        return;
      }
      setControlsEnabled(true);
      loadTrack(0, false);
    });
  }

  /* ── Arranque ─────────────────────────────────────────────────── */
  updateDate();
  updateAge();
  select(0, { sound: false });
  initMusicPlayer();

  if (window.location.hash === '#sobre-mi') {
    openAboutInstant();
  } else if (!motionReduced) {
    videoMain.play().catch(() => {});
  }

  if (motionReduced) {
    videoMain.pause();
  }

  // La transición necesita el radio real desde el primer frame.
  stage.style.setProperty('--wipe-r', '0px');
})();
