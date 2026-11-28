/**
 * KOZMINSKI ESCAPE: POLOWANIE NA ECTS
 * Główny silnik gry (js/game.js)
 * Akademia Leona Koźmińskiego (ALK) w Warszawie
 */

import './audio.js';

(function () {
  'use strict';

  // --- Elementy DOM ---
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  // HUD
  const ectsCounterEl = document.getElementById('ects-counter');
  const ectsProgressBarEl = document.getElementById('ects-progress-bar');
  const staminaBarEl = document.getElementById('stamina-bar');
  const staminaStatusEl = document.getElementById('stamina-status-text');
  const campusStatusEl = document.getElementById('campus-status');
  const audioToggleBtn = document.getElementById('btn-audio-toggle');
  const audioIconEl = document.getElementById('audio-icon');
  const pauseToggleBtn = document.getElementById('btn-pause-toggle');
  const pauseIconEl = document.getElementById('pause-icon');

  // Dymek profesora
  const speechBubbleEl = document.getElementById('speech-bubble');
  const professorQuoteEl = document.getElementById('professor-quote');

  // Wskaźnik bonusu
  const buffIndicatorEl = document.getElementById('active-buff-indicator');
  const buffIconEl = document.getElementById('buff-icon');
  const buffNameEl = document.getElementById('buff-name');
  const buffTimerEl = document.getElementById('buff-timer');

  // Modale
  const startModal = document.getElementById('start-modal');
  const gameOverModal = document.getElementById('game-over-modal');
  const victoryModal = document.getElementById('victory-modal');

  // Przyciski modali
  const btnStartGame = document.getElementById('btn-start-game');
  const btnRestartGame = document.getElementById('btn-restart-game');
  const btnVictoryRestart = document.getElementById('btn-victory-restart');

  // Statystyki końcowe
  const failEctsEl = document.getElementById('fail-ects-score');
  const failTimeEl = document.getElementById('fail-time-score');
  const failCoffeesEl = document.getElementById('fail-coffees-score');
  const victoryEctsEl = document.getElementById('victory-ects-score');
  const victoryTimeEl = document.getElementById('victory-time-score');

  // Przyciski dotykowe (#mobile-controls)
  const btnUp = document.getElementById('btn-up');
  const btnDown = document.getElementById('btn-down');
  const btnLeft = document.getElementById('btn-left');
  const btnRight = document.getElementById('btn-right');
  const btnSprint = document.getElementById('btn-sprint');

  // Przycisk Artylerii (odrzut profesora do kąta mapy)
  const btnArtillery = document.getElementById('btn-artillery');
  const artilleryStatusBadge = document.getElementById('artillery-status-badge');
  const btnMobileArtillery = document.getElementById('btn-mobile-artillery');

  // Dynamiczna Pogoda Gemini
  const weatherIconEl = document.getElementById('weather-icon');
  const weatherTitleEl = document.getElementById('weather-title');
  const weatherMechanicTagEl = document.getElementById('weather-mechanic-tag');
  const weatherDescriptionEl = document.getElementById('weather-description');
  const btnGeminiWeather = document.getElementById('btn-gemini-weather');
  const btnGeminiWeatherLabel = document.getElementById('btn-gemini-weather-label');
  const weatherToastEl = document.getElementById('weather-toast');
  const weatherToastIconEl = document.getElementById('weather-toast-icon');
  const weatherToastTitleEl = document.getElementById('weather-toast-title');
  const weatherToastSubEl = document.getElementById('weather-toast-sub');
  const manualWeatherBtns = document.querySelectorAll('[data-weather-select]');

  let artilleryCooldown = 0;
  const ARTILLERY_COOLDOWN_TIME = 10.0;
  let screenShakeDuration = 0;
  let blastParticles = [];

  // --- Stan Rozgrywki ---
  const TARGET_ECTS = 30;
  let gameState = 'START'; // 'START', 'PLAYING', 'PAUSED', 'GAMEOVER', 'VICTORY'
  let ectsCollected = 0;
  let coffeesDrunk = 0;
  let startTime = 0;
  let elapsedTime = 0;
  let lastFrameTime = performance.now();

  // --- Stan Pogody Gemini & Ręczny Wybór ---
  const WEATHER_PRESETS = {
    rain: {
      icon: '🌧️',
      title: 'Deszcz',
      tag: 'Patio: śliska posadzka · narzekający profesor',
      description: 'Deszczowa szaruga nad kampusem! Posadzka na Zielonym Patio ALK jest śliska, a profesor narzeka na pogodę.',
      quote: '„Znowu leje nad Patio! Uwaga na śliską posadzkę, panie Kowalski!”',
      rainQuotes: [
        '„Znowu leje nad Patio! Moje mokasyny do finansów behawioralnych całe mokre!”',
        '„Uwaga na śliską posadzkę na Patio ALK! Zaliczenie i tak nie ucieknie!”',
        '„Deszczowa szaruga, dach przecieka, a pan dalej bez przypisów APA?!”'
      ]
    },
    sunny: {
      icon: '☀️',
      title: 'Słońce',
      tag: 'Pewny chód · łagodniejszy egzaminator',
      description: 'Złociste promienie słońca dodają pewności kroku, a Egzaminator przymyka oko na drobiazgi.',
      quote: '„Piękna pogoda na kampusie! Może dziś dam trochę łatwiejszy zestaw pytań…”',
      rainQuotes: []
    },
    snow: {
      icon: '❄️',
      title: 'Śnieg',
      tag: 'Zimowe zaspy wokół Budynku D',
      description: 'Prószący śnieg i głębokie zaspy wokół Budynku D spowalniają ruch w tej części kampusu.',
      quote: '„Zasypało wejście do Budynku D! Kto dzisiaj odśnieża Katedrę Finansów?!”',
      rainQuotes: []
    },
    night: {
      icon: '🌙',
      title: 'Noc',
      tag: 'Nocne zakuwanie w Bibliotece · gwiazdy',
      description: 'Gwiaździsta noc! Lampka w Bibliotece (Bud. C) szybciej odnawia staminę, a ciemność kryje studenta.',
      quote: '„Późna noc w Bibliotece ALK… Kto jeszcze zakuwa przed sesją po godzinach?!”',
      rainQuotes: []
    },
    cloudy: {
      icon: '☁️',
      title: 'Zachmurzenie',
      tag: 'Standardowe warunki na kampusie',
      description: 'Umiarkowana aura nad kampusem ALK — standardowa przyczepność i czujność profesora.',
      quote: '„Standardowa aura na Koźmińskim — wracamy do normalnego tempa kolokwium!”',
      rainQuotes: []
    }
  };

  let currentWeather = 'cloudy';
  let isFetchingWeather = false;
  let hasDailyWeather = false;
  let weatherToastTimer = 0;

  // Cząsteczki pogodowe na Canvasie
  const raindrops = Array.from({ length: 95 }, () => ({
    x: Math.random() * 840,
    y: Math.random() * 540,
    len: 10 + Math.random() * 12,
    speed: 6.5 + Math.random() * 4.5
  }));
  const rainSplashes = [];
  const snowflakes = Array.from({ length: 85 }, () => ({
    x: Math.random() * 800,
    y: Math.random() * 540,
    r: 1.5 + Math.random() * 2.5,
    speed: 0.9 + Math.random() * 1.4,
    drift: Math.random() * Math.PI * 2
  }));
  const nightStars = Array.from({ length: 75 }, () => ({
    x: Math.random() * 800,
    y: Math.random() * 540,
    r: 0.8 + Math.random() * 1.5,
    phase: Math.random() * Math.PI * 2
  }));
  const sunMotes = Array.from({ length: 32 }, () => ({
    x: Math.random() * 800,
    y: Math.random() * 540,
    r: 1.8 + Math.random() * 2.8,
    phase: Math.random() * Math.PI * 2
  }));
  const cloudShadows = Array.from({ length: 4 }, (_, i) => ({
    x: i * 240,
    y: 40 + i * 115,
    w: 190 + (i % 2) * 60,
    h: 75 + (i % 3) * 18,
    speed: 10 + i * 3
  }));
  const snowDrifts = [
    { x: 26, y: 112, rx: 34, ry: 14 },
    { x: 120, y: 38, rx: 40, ry: 15 },
    { x: 215, y: 92, rx: 32, ry: 14 },
    { x: 86, y: 218, rx: 42, ry: 16 },
    { x: 222, y: 226, rx: 34, ry: 14 }
  ];

  // Sterowanie
  const keys = {
    up: false,
    down: false,
    left: false,
    right: false,
    sprint: false
  };

  // Cytaty Profesora z ALK
  const quotes = [
    "„Panie Kowalski! Termin oddania eseju minął wczoraj o północy!”",
    "„Czy pan myśli, że zaliczy pan Finanse Behawioralne bieganiem po Patio?!”",
    "„W Dziekanacie już drukują dla pana protokół wrześniowy!”",
    "„Proszę się natychmiast zatrzymać, Egzamin z Mikroekonomii nie poczeka!”",
    "„Gdzie jest pańska analiza SWOT i bibliografia w formacie APA?!”",
    "„Widzę pana za automatem z kawą w Budynku D!”",
    "„Brak obecności na wykładzie oznacza zerówkę!”",
    "„Kolego, punkty ECTS same się nie obronią!”"
  ];
  let quoteTimer = 0;
  let quoteDisplayTime = 0;

  // Strefy Kampusu ALK
  const zones = [
    { name: "Budynek D · Katedra Finansów", x: 0, y: 0, w: 260, h: 260, color: "#0d1b33" },
    { name: "Budynek A · Aula Główna", x: 540, y: 0, w: 260, h: 260, color: "#10213d" },
    { name: "Zielone Patio ALK", x: 260, y: 140, w: 280, h: 260, color: "#063022" },
    { name: "Budynek C · Biblioteka i Dziekanat", x: 0, y: 280, w: 260, h: 260, color: "#0f1d38" },
    { name: "Kawiarnia & Bistro Koźmiński", x: 540, y: 280, w: 260, h: 260, color: "#25180d" }
  ];

  // Ściany i Przeszkody w Kampusie (kolizje)
  const obstacles = [
    // Budynek D: meble katedry
    { x: 50, y: 50, w: 50, h: 35, label: "Katedra ALK" },
    { x: 150, y: 120, w: 40, h: 60, label: "Sala D-101" },
    // Budynek A: aula
    { x: 610, y: 60, w: 70, h: 35, label: "Rektorat" },
    { x: 690, y: 140, w: 45, h: 50, label: "Gabloty ALK" },
    // Zielone Patio: donice z roślinnością
    { x: 310, y: 190, w: 45, h: 35, label: "Patio ALK" },
    { x: 445, y: 190, w: 45, h: 35, label: "Patio ALK" },
    { x: 375, y: 310, w: 50, h: 35, label: "Ławka Patio" },
    // Budynek C: regały
    { x: 60, y: 350, w: 60, h: 45, label: "Biblioteka" },
    { x: 160, y: 420, w: 45, h: 50, label: "Dziekanat" },
    // Bistro ALK: kawiarnia
    { x: 600, y: 360, w: 50, h: 45, label: "Lada Bistro" },
    { x: 700, y: 410, w: 45, h: 45, label: "Stoliki Bistro" }
  ];

  // Gracz (Student)
  const player = {
    x: 400,
    y: 270,
    vx: 0,
    vy: 0,
    radius: 14,
    baseSpeed: 3.2,
    sprintSpeed: 5.6,
    stamina: 100,
    maxStamina: 100,
    staminaDrain: 28,
    staminaRegen: 20,
    isExhausted: false,
    speedBuffDuration: 0,
    shieldBuffDuration: 0,
    direction: { x: 0, y: 1 }
  };

  // Egzaminator (Profesor)
  // Bezpieczna pozycja startowa z dala od wszelkich przeszkód
  const professor = {
    x: 670,
    y: 90,
    radius: 15,
    speed: 2.3,
    baseSpeed: 2.3,
    alertSpeed: 3.6,
    isChasing: false,
    direction: { x: -1, y: 0 },
    patrolTarget: { x: 120, y: 220 },
    patrolTimer: 0,
    freezeDuration: 0, // Cyber-freeze
    stepCycle: 0
  };

  // Przedmioty do zebrania
  let items = [];

  function spawnItems() {
    items = [];
    for (let i = 0; i < 14; i++) {
      spawnItem('ECTS');
    }
    for (let i = 0; i < 3; i++) {
      spawnItem('COFFEE');
    }
    for (let i = 0; i < 2; i++) {
      spawnItem('SHIELD');
    }
  }

  function spawnItem(type) {
    let valid = false;
    let x = 0, y = 0;
    let tries = 0;

    while (!valid && tries < 100) {
      tries++;
      x = 35 + Math.random() * (canvas.width - 70);
      y = 35 + Math.random() * (canvas.height - 70);

      const collidesObstacle = obstacles.some(obs =>
        x > obs.x - 18 && x < obs.x + obs.w + 18 &&
        y > obs.y - 18 && y < obs.y + obs.h + 18
      );

      const tooClose = items.some(item => {
        const dx = item.x - x;
        const dy = item.y - y;
        return Math.sqrt(dx * dx + dy * dy) < 32;
      });

      if (!collidesObstacle && !tooClose) {
        valid = true;
      }
    }

    if (valid) {
      items.push({
        x: x,
        y: y,
        radius: type === 'ECTS' ? 10 : 12,
        type: type,
        pulseOffset: Math.random() * Math.PI * 2
      });
    }
  }

  // --- Zarządzanie stanem i modalami ---
  function showModal(modal) {
    [startModal, gameOverModal, victoryModal].forEach(m => m.classList.add('hidden'));
    if (modal) {
      modal.classList.remove('hidden');
    }
  }

  function formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }

  function applyWeatherDecision(decision) {
    const weatherKey = WEATHER_PRESETS[decision.weather] ? decision.weather : 'cloudy';
    const preset = WEATHER_PRESETS[weatherKey];
    currentWeather = weatherKey;

    document.body.setAttribute('data-weather', weatherKey);

    manualWeatherBtns.forEach((btn) => {
      const isSelected = btn.getAttribute('data-weather-select') === weatherKey;
      btn.classList.toggle('active', isSelected);
      btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    });

    if (weatherIconEl) weatherIconEl.textContent = preset.icon;
    if (weatherTitleEl) weatherTitleEl.textContent = decision.label || preset.title;
    if (weatherMechanicTagEl) weatherMechanicTagEl.textContent = preset.tag;
    if (weatherDescriptionEl) {
      weatherDescriptionEl.textContent = decision.description || preset.description;
      weatherDescriptionEl.classList.remove('weather-error');
    }

    if (weatherToastEl) {
      if (weatherToastIconEl) weatherToastIconEl.textContent = preset.icon;
      if (weatherToastTitleEl) weatherToastTitleEl.textContent = decision.label || preset.title;
      if (weatherToastSubEl) weatherToastSubEl.textContent = preset.tag;
      weatherToastEl.classList.remove('hidden');
      weatherToastTimer = 4.2;
    }

    if (decision.professorQuote && gameState === 'PLAYING') {
      triggerProfessorQuote(decision.professorQuote, true);
    }

    if (window.SoundSystem) {
      window.SoundSystem.play('weather');
    }
  }

  function setManualWeather(weatherKey) {
    const preset = WEATHER_PRESETS[weatherKey];
    if (!preset) return;
    applyWeatherDecision({
      weather: weatherKey,
      label: preset.title,
      description: preset.description,
      professorQuote: preset.quote
    });
  }

  async function requestGeminiWeather(isAutoStart = false) {
    if (isFetchingWeather) return;
    isFetchingWeather = true;

    if (btnGeminiWeather) {
      btnGeminiWeather.disabled = true;
      btnGeminiWeather.classList.add('is-loading');
    }
    if (btnGeminiWeatherLabel) {
      btnGeminiWeatherLabel.textContent = 'Gemini myśli...';
    }

    try {
      const response = await fetch('./api/weather', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ectsCollected,
          elapsedTime,
          currentZone: campusStatusEl ? campusStatusEl.textContent : 'Kampus Główny ALK',
          currentWeather
        })
      });

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        if (response.status === 404 || response.status === 405) {
          throw new Error('STATIC_HOSTING');
        }
        throw new Error('Błąd odpowiedzi serwera Gemini.');
      }

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || 'Błąd połączenia z serwerem Gemini.');
      }

      applyWeatherDecision(payload);
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : 'Nie udało się pobrać pogody z Gemini.';
      if (rawMsg === 'STATIC_HOSTING') {
        const loaded = await loadDailyWeatherFromRepo();
        if (!isAutoStart && !loaded && weatherDescriptionEl) {
          weatherDescriptionEl.textContent =
            'Tryb statyczny (GitHub Pages): użyj przycisków 1–5 lub uruchom workflow GitHub Actions dla dziennej pogody.';
          weatherDescriptionEl.classList.remove('weather-error');
        }
      } else if (weatherDescriptionEl) {
        weatherDescriptionEl.textContent = rawMsg;
        weatherDescriptionEl.classList.add('weather-error');
      }
    } finally {
      isFetchingWeather = false;
      if (btnGeminiWeather) {
        btnGeminiWeather.disabled = false;
        btnGeminiWeather.classList.remove('is-loading');
      }
      if (btnGeminiWeatherLabel) {
        btnGeminiWeatherLabel.textContent = 'Aura Gemini';
      }
    }
  }

  async function loadDailyWeatherFromRepo() {
    const candidates = ['./daily-weather.json', './public/daily-weather.json'];
    for (const url of candidates) {
      try {
        const response = await fetch(url, { cache: 'no-store' });
        const contentType = response.headers.get('content-type') || '';
        if (!response.ok || !contentType.includes('application/json')) continue;
        const data = await response.json();
        if (data && WEATHER_PRESETS[data.weather]) {
          hasDailyWeather = true;
          applyWeatherDecision(data);
          return true;
        }
      } catch {
        // Spróbuj kolejnej ścieżki
      }
    }
    return false;
  }
  loadDailyWeatherFromRepo();

  function triggerProfessorQuote(text, skipFreeze = false) {
    let quote = text;
    if (!quote) {
      if (currentWeather === 'rain' && WEATHER_PRESETS.rain.rainQuotes.length > 0 && Math.random() < 0.75) {
        const rq = WEATHER_PRESETS.rain.rainQuotes;
        quote = rq[Math.floor(Math.random() * rq.length)];
      } else {
        quote = quotes[Math.floor(Math.random() * quotes.length)];
      }
    }
    professorQuoteEl.textContent = quote;
    speechBubbleEl.classList.remove('hidden-dialogue');
    quoteDisplayTime = 4.2;

    // Po trudnym pytaniu profesor na moment zamiera (cyber-freeze)
    if (!skipFreeze && Math.random() < 0.45 && gameState === 'PLAYING') {
      professor.freezeDuration = 1.8;
      if (window.SoundSystem) window.SoundSystem.play('freeze');
    }
  }

  function startGame() {
    gameState = 'PLAYING';
    ectsCollected = 0;
    coffeesDrunk = 0;
    startTime = performance.now();
    elapsedTime = 0;

    if (ectsCounterEl) ectsCounterEl.textContent = '0';
    if (ectsProgressBarEl) ectsProgressBarEl.style.width = '0%';
    if (pauseIconEl) pauseIconEl.textContent = '⏸';

    spawnItems();

    // Reset gracza
    player.x = 400;
    player.y = 270;
    player.vx = 0;
    player.vy = 0;
    player.stamina = player.maxStamina;
    player.isExhausted = false;
    player.speedBuffDuration = 0;
    player.shieldBuffDuration = 0;

    // Reset profesora na otwartej przestrzeni
    professor.x = 670;
    professor.y = 90;
    professor.speed = professor.baseSpeed;
    professor.isChasing = false;
    professor.freezeDuration = 0;
    professor.patrolTarget = { x: 120, y: 220 };

    // Zapewnienie, że profesor nie koliduje z żadną przeszkodą
    freePositionIfNeeded(professor);

    // Reset Artylerii
    artilleryCooldown = 0;
    screenShakeDuration = 0;
    blastParticles = [];
    if (artilleryStatusBadge) {
      artilleryStatusBadge.textContent = 'GOTOWA';
      artilleryStatusBadge.classList.add('ready');
    }
    if (btnArtillery) {
      btnArtillery.classList.remove('on-cooldown');
      btnArtillery.disabled = false;
    }
    if (btnMobileArtillery) {
      btnMobileArtillery.classList.remove('on-cooldown');
      btnMobileArtillery.disabled = false;
    }

    // Ukrycie modali
    showModal(null);
    triggerProfessorQuote("„Rozpoczynamy kolokwium z Zasad Ekonomii! Nikomu nie pozwolę uciec!”");

    if (window.SoundSystem) {
      window.SoundSystem.init();
    }

    // Automatyczna decyzja pogodowa Gemini na start semestru (jeśli nie wczytano dziennej)
    if (!hasDailyWeather) {
      requestGeminiWeather(true);
    }
  }

  function gameOver() {
    gameState = 'GAMEOVER';
    failEctsEl.textContent = ectsCollected;
    failTimeEl.textContent = formatTime(elapsedTime);
    failCoffeesEl.textContent = coffeesDrunk;
    showModal(gameOverModal);

    if (window.SoundSystem) {
      window.SoundSystem.play('hit');
    }
  }

  function victory() {
    gameState = 'VICTORY';
    victoryEctsEl.textContent = TARGET_ECTS;
    victoryTimeEl.textContent = formatTime(elapsedTime);
    showModal(victoryModal);

    if (window.SoundSystem) {
      window.SoundSystem.play('win');
    }
  }

  // --- Obsługa Sterowania Klawiaturą ---
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.up = true;
    if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.down = true;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = true;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = true;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'Space') keys.sprint = true;

    // Klawisz R: Artyleria (odrzut profesora)
    if (e.code === 'KeyR') fireArtillery();

    // Klawisz G: Decyzja pogodowa Gemini
    if (e.code === 'KeyG') requestGeminiWeather();

    // Klawisze 1-5: Ręczna zmiana pogody
    if (e.code === 'Digit1') setManualWeather('rain');
    if (e.code === 'Digit2') setManualWeather('sunny');
    if (e.code === 'Digit3') setManualWeather('snow');
    if (e.code === 'Digit4') setManualWeather('night');
    if (e.code === 'Digit5') setManualWeather('cloudy');

    if (e.code === 'KeyM') toggleAudio();
    if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.up = false;
    if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.down = false;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = false;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = false;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'Space') keys.sprint = false;
  });

  // Tworzenie cząsteczek eksplozji retro
  function createBlast(x, y) {
    const colors = ['#f2a900', '#ffc740', '#ef4444', '#f8fafc', '#dc2626'];
    for (let i = 0; i < 22; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.8 + Math.random() * 4.5;
      blastParticles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 3 + Math.random() * 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 0.5 + Math.random() * 0.35,
        maxLife: 0.85
      });
    }
  }

  // Funkcja Artylerii - odrzuca wykładowcę w najdalszy kąt mapy
  function fireArtillery() {
    if (gameState !== 'PLAYING' || artilleryCooldown > 0) return;

    // 4 bezpieczne narożniki mapy (Budynek D, Aula Główna, Biblioteka/Dziekanat, Bistro)
    const corners = [
      { x: 45, y: 135, name: "Narożnik Budynku D" },
      { x: 745, y: 55, name: "Narożnik Auli Głównej" },
      { x: 50, y: 490, name: "Narożnik Dziekanatu" },
      { x: 745, y: 490, name: "Narożnik Bistro ALK" }
    ];

    // Znajdź narożnik najbardziej oddalony od studenta dla maksymalnego bezpieczeństwa
    let farthestCorner = corners[0];
    let maxDist = -1;
    for (const c of corners) {
      const d = Math.hypot(player.x - c.x, player.y - c.y);
      if (d > maxDist) {
        maxDist = d;
        farthestCorner = c;
      }
    }

    // Dawna pozycja do fali uderzeniowej
    const oldX = professor.x;
    const oldY = professor.y;

    // Przemieszczenie profesora w wybrany kąt
    professor.x = farthestCorner.x;
    professor.y = farthestCorner.y;
    professor.direction = { x: 0, y: 0 };
    professor.patrolTarget = { x: canvas.width / 2, y: canvas.height / 2 };
    freePositionIfNeeded(professor);

    // Zamrożenie i dezorientacja po uderzeniu fali
    professor.freezeDuration = 2.4;
    professor.isChasing = false;

    // Wstrząs ekranu i efekty wizualne
    screenShakeDuration = 0.45;
    createBlast(oldX, oldY);
    createBlast(farthestCorner.x, farthestCorner.y);

    // Efekt dźwiękowy artylerii
    if (window.SoundSystem) {
      window.SoundSystem.play('artillery');
    }

    // Zabawna reakcja profesora w dymku dialogowym
    const artilleryQuotes = [
      "„Co to za nalot?! Kto zatwierdził manewr artyleryjski w Budynku D?!”",
      "„Znowu remont w Dziekanacie?! Zostałem odrzucony na drugi koniec kampusu!”",
      "„Zarządzenie Rektora: Natychmiastowa dyslokacja do kąta sali!”",
      "„Panie Kowalski! Użycie artylerii na kolokwium jest niezgodne z regulaminem ALK!”",
      "„Ewakuacja do narożnika! Zabezpieczyć protokoły egzaminacyjne!”"
    ];
    triggerProfessorQuote(artilleryQuotes[Math.floor(Math.random() * artilleryQuotes.length)]);

    // Rozpoczęcie cooldownu
    artilleryCooldown = ARTILLERY_COOLDOWN_TIME;
  }

  // --- Obsługa Przycisków Dotykowych (#mobile-controls) ---
  function bindTouchBtn(element, keyName) {
    if (!element) return;
    const startHandler = (e) => {
      e.preventDefault();
      keys[keyName] = true;
      element.classList.add('active');
    };
    const endHandler = (e) => {
      e.preventDefault();
      keys[keyName] = false;
      element.classList.remove('active');
    };

    element.addEventListener('pointerdown', startHandler);
    element.addEventListener('pointerup', endHandler);
    element.addEventListener('pointercancel', endHandler);
    element.addEventListener('pointerleave', endHandler);
  }

  bindTouchBtn(btnUp, 'up');
  bindTouchBtn(btnDown, 'down');
  bindTouchBtn(btnLeft, 'left');
  bindTouchBtn(btnRight, 'right');
  bindTouchBtn(btnSprint, 'sprint');

  // Podpięcie przycisków Artylerii
  if (btnArtillery) {
    btnArtillery.addEventListener('click', fireArtillery);
  }
  if (btnMobileArtillery) {
    btnMobileArtillery.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      fireArtillery();
    });
  }

  // Przełącznik Dźwięku
  function toggleAudio() {
    if (window.SoundSystem) {
      const isMuted = window.SoundSystem.toggleMute();
      audioIconEl.textContent = isMuted ? '🔇' : '🔊';
      audioToggleBtn.title = isMuted ? "Włącz dźwięk (M)" : "Wycisz dźwięk (M)";
    }
  }
  audioToggleBtn.addEventListener('click', toggleAudio);

  // Przełącznik Pauzy
  function togglePause() {
    if (gameState === 'PLAYING') {
      gameState = 'PAUSED';
      pauseIconEl.textContent = '▶';
    } else if (gameState === 'PAUSED') {
      gameState = 'PLAYING';
      pauseIconEl.textContent = '⏸';
      lastFrameTime = performance.now();
    }
  }
  pauseToggleBtn.addEventListener('click', togglePause);

  // Przyciski Modali i Pogody Gemini
  btnStartGame.addEventListener('click', startGame);
  btnRestartGame.addEventListener('click', startGame);
  btnVictoryRestart.addEventListener('click', startGame);
  if (btnGeminiWeather) {
    btnGeminiWeather.addEventListener('click', () => requestGeminiWeather(false));
  }
  manualWeatherBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const weatherKey = btn.getAttribute('data-weather-select');
      if (weatherKey) setManualWeather(weatherKey);
    });
  });

  // --- Kolizje prostokąt - okrąg ---
  function checkCircleRectCollision(cx, cy, cr, rx, ry, rw, rh) {
    const testX = Math.max(rx, Math.min(cx, rx + rw));
    const testY = Math.max(ry, Math.min(cy, ry + rh));
    const distX = cx - testX;
    const distY = cy - testY;
    return (distX * distX + distY * distY) < (cr * cr);
  }

  function isPositionBlocked(x, y, radius) {
    // Krawędzie canvasu
    if (x - radius < 10 || x + radius > canvas.width - 10 ||
        y - radius < 10 || y + radius > canvas.height - 10) {
      return true;
    }
    // Przeszkody
    for (const obs of obstacles) {
      if (checkCircleRectCollision(x, y, radius, obs.x, obs.y, obs.w, obs.h)) {
        return true;
      }
    }
    return false;
  }

  function freePositionIfNeeded(entity) {
    if (!isPositionBlocked(entity.x, entity.y, entity.radius)) return;
    // Jeśli z jakiegoś powodu byt utknął w przeszkodzie, wypchnij go
    for (let r = 5; r <= 80; r += 5) {
      for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 4) {
        const nx = entity.x + Math.cos(angle) * r;
        const ny = entity.y + Math.sin(angle) * r;
        if (!isPositionBlocked(nx, ny, entity.radius)) {
          entity.x = nx;
          entity.y = ny;
          return;
        }
      }
    }
  }

  // --- Aktualizacja Fizyki & Logiki Gry ---
  function update(dt) {
    if (gameState !== 'PLAYING') return;

    elapsedTime = (performance.now() - startTime) / 1000;

    // 0. Obsługa cooldownu Artylerii i wstrząsu ekranu
    if (artilleryCooldown > 0) {
      artilleryCooldown -= dt;
      if (artilleryCooldown <= 0) {
        artilleryCooldown = 0;
        if (artilleryStatusBadge) {
          artilleryStatusBadge.textContent = 'GOTOWA';
          artilleryStatusBadge.classList.add('ready');
        }
        if (btnArtillery) {
          btnArtillery.classList.remove('on-cooldown');
          btnArtillery.disabled = false;
        }
        if (btnMobileArtillery) {
          btnMobileArtillery.classList.remove('on-cooldown');
          btnMobileArtillery.disabled = false;
        }
      } else {
        if (artilleryStatusBadge) {
          artilleryStatusBadge.textContent = `${Math.ceil(artilleryCooldown)}s`;
          artilleryStatusBadge.classList.remove('ready');
        }
        if (btnArtillery) {
          btnArtillery.classList.add('on-cooldown');
          btnArtillery.disabled = true;
        }
        if (btnMobileArtillery) {
          btnMobileArtillery.classList.add('on-cooldown');
          btnMobileArtillery.disabled = true;
        }
      }
    } else {
      if (artilleryStatusBadge && !artilleryStatusBadge.classList.contains('ready')) {
        artilleryStatusBadge.textContent = 'GOTOWA';
        artilleryStatusBadge.classList.add('ready');
      }
    }

    if (screenShakeDuration > 0) {
      screenShakeDuration -= dt;
    }

    // Aktualizacja cząsteczek eksplozji
    for (let i = blastParticles.length - 1; i >= 0; i--) {
      const p = blastParticles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= dt;
      if (p.life <= 0) {
        blastParticles.splice(i, 1);
      }
    }

    if (weatherToastTimer > 0) {
      weatherToastTimer -= dt;
      if (weatherToastTimer <= 0 && weatherToastEl) {
        weatherToastEl.classList.add('hidden');
      }
    }

    // Animacja cząsteczek pogody
    if (currentWeather === 'rain') {
      for (const drop of raindrops) {
        drop.x -= drop.speed * 0.25 * (dt * 60);
        drop.y += drop.speed * (dt * 60);
        if (drop.y > canvas.height) {
          if (drop.x >= 260 && drop.x <= 540 && Math.random() < 0.25) {
            rainSplashes.push({ x: drop.x, y: 140 + Math.random() * 260, r: 1, life: 0.3 });
          }
          drop.y = -drop.len;
          drop.x = Math.random() * (canvas.width + 60);
        }
      }
      for (let i = rainSplashes.length - 1; i >= 0; i--) {
        rainSplashes[i].r += dt * 18;
        rainSplashes[i].life -= dt;
        if (rainSplashes[i].life <= 0) rainSplashes.splice(i, 1);
      }
    } else if (currentWeather === 'snow') {
      for (const flake of snowflakes) {
        flake.drift += dt * 2.2;
        flake.x += Math.sin(flake.drift) * 0.55 * (dt * 60);
        flake.y += flake.speed * (dt * 60);
        if (flake.y > canvas.height) {
          flake.y = -4;
          flake.x = Math.random() * canvas.width;
        }
      }
    } else if (currentWeather === 'cloudy') {
      for (const c of cloudShadows) {
        c.x += c.speed * dt;
        if (c.x - c.w / 2 > canvas.width) c.x = -c.w;
      }
    }

    // 1. Dymek z wypowiedziami profesora
    if (quoteDisplayTime > 0) {
      quoteDisplayTime -= dt;
      if (quoteDisplayTime <= 0) {
        speechBubbleEl.classList.add('hidden-dialogue');
      }
    }
    const quoteInterval = currentWeather === 'rain' ? 5.2 : 8.5;
    quoteTimer += dt;
    if (quoteTimer > quoteInterval) {
      quoteTimer = 0;
      triggerProfessorQuote();
    }

    // Strefy specjalne dla pogody
    const inPatio = player.x >= 260 && player.x <= 540 && player.y >= 140 && player.y <= 400;
    const inBuildingD = player.x <= 265 && player.y <= 265;
    const inLibrary = player.x <= 260 && player.y >= 280;

    // 2. Obsługa staminy i sprintu gracza
    const isSprintKey = keys.sprint;
    const isMoving = keys.up || keys.down || keys.left || keys.right;

    let regenMultiplier = 1.0;
    if (currentWeather === 'sunny') regenMultiplier = 1.25;
    if (currentWeather === 'night' && inLibrary) regenMultiplier = 1.5;

    let isSprinting = false;
    if (isSprintKey && isMoving && player.stamina > 0 && !player.isExhausted) {
      isSprinting = true;
      player.stamina -= player.staminaDrain * dt;
      if (player.stamina <= 0) {
        player.stamina = 0;
        player.isExhausted = true;
      }
    } else {
      player.stamina += player.staminaRegen * regenMultiplier * dt;
      if (player.stamina >= player.maxStamina) {
        player.stamina = player.maxStamina;
        player.isExhausted = false;
      } else if (player.stamina > 25) {
        player.isExhausted = false;
      }
    }

    // Pasek staminy w HUD
    const staminaPercent = (player.stamina / player.maxStamina) * 100;
    staminaBarEl.style.width = `${staminaPercent}%`;
    if (player.isExhausted) {
      staminaBarEl.classList.add('exhausted');
      staminaStatusEl.textContent = 'WYCZERPANY!';
      staminaStatusEl.style.color = '#ef4444';
    } else {
      staminaBarEl.classList.remove('exhausted');
      staminaStatusEl.textContent = isSprinting ? 'SPRINTUJESZ!' : 'GOTOWY (SHIFT)';
      staminaStatusEl.style.color = isSprinting ? '#ffc740' : '#10b981';
    }

    // 3. Obsługa buffów gracza
    let speedMultiplier = 1.0;
    if (player.speedBuffDuration > 0) {
      player.speedBuffDuration -= dt;
      speedMultiplier = 1.55;
    }
    if (player.shieldBuffDuration > 0) {
      player.shieldBuffDuration -= dt;
    }

    // Modyfikatory prędkości zależne od pogody Gemini
    if (currentWeather === 'sunny') {
      speedMultiplier *= 1.12; // Pewny chód studenta
    } else if (currentWeather === 'snow' && inBuildingD) {
      speedMultiplier *= 0.72; // Zimowe zaspy wokół Budynku D
    }

    // Aktualizacja wskaźnika aktywnego buffa w HUD
    if (player.speedBuffDuration > 0) {
      buffIndicatorEl.classList.remove('hidden');
      buffIconEl.textContent = '☕';
      buffNameEl.textContent = 'Espresso ALK (+55% prędkości)';
      buffTimerEl.textContent = `${Math.ceil(player.speedBuffDuration)}s`;
    } else if (player.shieldBuffDuration > 0) {
      buffIndicatorEl.classList.remove('hidden');
      buffIconEl.textContent = '🪪';
      buffNameEl.textContent = 'Legitymacja ALK (Nietykalność)';
      buffTimerEl.textContent = `${Math.ceil(player.shieldBuffDuration)}s`;
    } else {
      buffIndicatorEl.classList.add('hidden');
    }

    // 4. Ruch Gracza (Studenta) — z uwzględnieniem śliskiej posadzki na Patio w deszczu
    let moveX = 0;
    let moveY = 0;
    if (keys.up) moveY -= 1;
    if (keys.down) moveY += 1;
    if (keys.left) moveX -= 1;
    if (keys.right) moveX += 1;

    if (moveX !== 0 && moveY !== 0) {
      moveX *= 0.7071;
      moveY *= 0.7071;
    }

    const currentSpeed = (isSprinting ? player.sprintSpeed : player.baseSpeed) * speedMultiplier;
    let stepX = moveX * currentSpeed;
    let stepY = moveY * currentSpeed;

    if (currentWeather === 'rain') {
      const friction = inPatio ? 0.90 : 0.72;
      const accel = inPatio ? 0.16 : 0.34;
      const frameFriction = Math.pow(friction, dt * 60);
      player.vx = player.vx * frameFriction + stepX * accel * (dt * 60);
      player.vy = player.vy * frameFriction + stepY * accel * (dt * 60);
      const maxSlipSpeed = currentSpeed * (inPatio ? 1.18 : 1.02);
      const mag = Math.hypot(player.vx, player.vy);
      if (mag > maxSlipSpeed) {
        player.vx = (player.vx / mag) * maxSlipSpeed;
        player.vy = (player.vy / mag) * maxSlipSpeed;
      }
      stepX = player.vx;
      stepY = player.vy;
    } else {
      player.vx = stepX;
      player.vy = stepY;
    }

    const targetX = player.x + stepX;
    const targetY = player.y + stepY;

    if (moveX !== 0 || moveY !== 0) {
      player.direction.x = moveX;
      player.direction.y = moveY;
    }

    // Odrębne testowanie osi X i Y dla płynnego ślizgania się po ścianach
    if (!isPositionBlocked(targetX, player.y, player.radius)) {
      player.x = targetX;
    } else {
      player.vx = 0;
    }
    if (!isPositionBlocked(player.x, targetY, player.radius)) {
      player.y = targetY;
    } else {
      player.vy = 0;
    }

    // 5. Aktualizacja strefy kampusu w HUD
    for (const z of zones) {
      if (player.x >= z.x && player.x <= z.x + z.w && player.y >= z.y && player.y <= z.y + z.h) {
        campusStatusEl.textContent = z.name;
        break;
      }
    }

    // 6. RUCH I SZTUCZNA INTELIGENCJA PROFESORA (EGZAMINATORA)
    // Sprawdzenie stanu zamrożenia (cyber-freeze)
    if (professor.freezeDuration > 0) {
      professor.freezeDuration -= dt;
      // Podczas zamrożenia profesor nie porusza się
    } else {
      const distToPlayer = Math.hypot(player.x - professor.x, player.y - professor.y);

      let detectRange = 260;
      let chaseSpeed = professor.alertSpeed;
      let patrolSpeed = professor.baseSpeed;

      if (currentWeather === 'sunny') {
        detectRange = 195;
        chaseSpeed = 3.05;
        patrolSpeed = 2.05;
      } else if (currentWeather === 'night') {
        detectRange = 190;
      } else if (currentWeather === 'rain') {
        chaseSpeed = professor.alertSpeed * 0.92;
        patrolSpeed = professor.baseSpeed * 0.92;
      } else if (currentWeather === 'snow' && professor.x <= 265 && professor.y <= 265) {
        chaseSpeed = professor.alertSpeed * 0.80;
        patrolSpeed = professor.baseSpeed * 0.80;
      }

      // Wykrycie gracza: goni, chyba że gracz ma aktywną tarczę legitymacji
      if (player.shieldBuffDuration > 0) {
        professor.isChasing = false;
        professor.speed = patrolSpeed * 0.75;
      } else if (distToPlayer < detectRange) {
        professor.isChasing = true;
        professor.speed = chaseSpeed;
      } else {
        professor.isChasing = false;
        professor.speed = patrolSpeed;
      }

      // Wybór celu ruchu profesora
      let targetX = player.x;
      let targetY = player.y;

      if (!professor.isChasing) {
        // Płynny patrol po kampusie
        professor.patrolTimer += dt;
        const distToPatrol = Math.hypot(professor.patrolTarget.x - professor.x, professor.patrolTarget.y - professor.y);

        if (distToPatrol < 40 || professor.patrolTimer > 7.0) {
          professor.patrolTimer = 0;
          // Wybierz nowy, gwarantowanie wolny punkt w kampusie
          const patrolSpots = [
            { x: 120, y: 100 },
            { x: 670, y: 100 },
            { x: 400, y: 160 },
            { x: 400, y: 380 },
            { x: 130, y: 460 },
            { x: 670, y: 460 }
          ];
          const nextSpot = patrolSpots[Math.floor(Math.random() * patrolSpots.length)];
          professor.patrolTarget = nextSpot;
        }

        targetX = professor.patrolTarget.x;
        targetY = professor.patrolTarget.y;
      }

      // Algorytm omijania przeszkód dla Profesora (Raycast Steering)
      const baseAngle = Math.atan2(targetY - professor.y, targetX - professor.x);
      const angleOffsets = [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, Math.PI / 2, -Math.PI / 2];
      let moved = false;

      for (const offset of angleOffsets) {
        const testAngle = baseAngle + offset;
        const stepDist = professor.speed;
        const nextX = professor.x + Math.cos(testAngle) * stepDist;
        const nextY = professor.y + Math.sin(testAngle) * stepDist;

        if (!isPositionBlocked(nextX, nextY, professor.radius)) {
          professor.x = nextX;
          professor.y = nextY;
          professor.direction.x = Math.cos(testAngle);
          professor.direction.y = Math.sin(testAngle);
          moved = true;
          break;
        }
      }

      // Jeśli profesor został zablokowany, awaryjnie spróbuj wolnej pozycji
      if (!moved) {
        freePositionIfNeeded(professor);
      }

      professor.stepCycle += dt * 8;
    }

    // 7. Sprawdzenie złapania studenta przez Profesora
    const currentDist = Math.hypot(player.x - professor.x, player.y - professor.y);
    if (currentDist < player.radius + professor.radius) {
      if (player.shieldBuffDuration <= 0 && professor.freezeDuration <= 0) {
        gameOver();
        return;
      }
    }

    // 8. Zbieranie przedmiotów
    for (let i = items.length - 1; i >= 0; i--) {
      const item = items[i];
      const dist = Math.hypot(player.x - item.x, player.y - item.y);

      if (dist < player.radius + item.radius) {
        if (item.type === 'ECTS') {
          ectsCollected++;
          ectsCounterEl.textContent = ectsCollected;
          const pct = Math.min(100, (ectsCollected / TARGET_ECTS) * 100);
          ectsProgressBarEl.style.width = `${pct}%`;

          // Odtwórz 8-bitowy dwuton monety
          if (window.SoundSystem) window.SoundSystem.play('ects');

          if (ectsCollected >= TARGET_ECTS) {
            victory();
            return;
          }
          // Spawnowanie kolejnego punktu ECTS
          spawnItem('ECTS');
        } else if (item.type === 'COFFEE') {
          coffeesDrunk++;
          player.speedBuffDuration = 6.0;
          player.stamina = player.maxStamina;

          // Odtwórz dźwięk przyspieszenia
          if (window.SoundSystem) window.SoundSystem.play('coffee');
          triggerProfessorQuote("„Kawa nie pomoże panu napisać kolokwium szybciej!”");
          setTimeout(() => spawnItem('COFFEE'), 11000);
        } else if (item.type === 'SHIELD') {
          player.shieldBuffDuration = 5.0;

          // Odtwórz akord sinusoidalny tarczy
          if (window.SoundSystem) window.SoundSystem.play('shield');
          triggerProfessorQuote("„Legitymacja ważna, ale niech pan uważa na frekwencję!”");
          setTimeout(() => spawnItem('SHIELD'), 15000);
        }

        items.splice(i, 1);
      }
    }
  }

  // --- Renderowanie Świata Gry (Canvas 2D) ---
  function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    if (screenShakeDuration > 0) {
      const shakeMag = Math.min(10, screenShakeDuration * 16);
      const sx = (Math.random() - 0.5) * shakeMag;
      const sy = (Math.random() - 0.5) * shakeMag;
      ctx.translate(sx, sy);
    }

    // 1. Tło Kampusu - Poszczególne Budynki i Strefy
    for (const z of zones) {
      ctx.fillStyle = z.color;
      ctx.fillRect(z.x, z.y, z.w, z.h);

      // Kafelkowany wzór posadzki uczelnianej
      ctx.strokeStyle = "rgba(255, 255, 255, 0.04)";
      ctx.lineWidth = 1;
      ctx.strokeRect(z.x, z.y, z.w, z.h);

      // Etykieta strefy
      ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
      ctx.font = "bold 11px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText(z.name.toUpperCase(), z.x + 14, z.y + 24);
    }

    // 2. Zielone Patio ALK - Trawa i Centralna Strefa
    ctx.fillStyle = currentWeather === 'rain'
      ? "rgba(56, 189, 248, 0.22)"
      : currentWeather === 'snow'
        ? "rgba(186, 230, 253, 0.20)"
        : "rgba(16, 185, 129, 0.18)";
    ctx.fillRect(260, 140, 280, 260);

    // Efekt śliskiej posadzki na Patio podczas deszczu
    if (currentWeather === 'rain') {
      ctx.strokeStyle = "rgba(125, 211, 252, 0.28)";
      ctx.lineWidth = 2;
      ctx.strokeRect(262, 142, 276, 256);
      for (const s of rainSplashes) {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(186, 230, 253, ${s.life * 2.2})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }

    // Zimowe zaspy wokół Budynku D przy opadach śniegu
    if (currentWeather === 'snow') {
      for (const drift of snowDrifts) {
        ctx.beginPath();
        ctx.ellipse(drift.x, drift.y, drift.rx, drift.ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(224, 242, 254, 0.36)";
        ctx.fill();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }

    // Herb / Fontanna w centrum Patio
    ctx.beginPath();
    ctx.arc(400, 270, 28, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 34, 68, 0.75)";
    ctx.fill();
    ctx.strokeStyle = "#f2a900";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = "#ffc740";
    ctx.font = "bold 13px 'Plus Jakarta Sans', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("ALK", 400, 270);

    // 3. Przeszkody Kampusu (Biurka, Stoły, Donice Patio)
    for (const obs of obstacles) {
      // Cień retro pod przeszkodą
      ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
      ctx.fillRect(obs.x + 4, obs.y + 4, obs.w, obs.h);

      // Korpus przeszkody
      ctx.fillStyle = "#001a33";
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);

      // Ramka mebla
      ctx.strokeStyle = obs.label.includes("Patio") ? "#10b981" : "rgba(242, 169, 0, 0.5)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

      // Opis mebla
      ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
      ctx.font = "9px 'Plus Jakarta Sans', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(obs.label, obs.x + obs.w / 2, obs.y + obs.h / 2);
    }

    // 4. Przedmioty do zebrania (ECTS, Kawa, Legitymacja)
    const timeNow = performance.now() * 0.0035;
    for (const item of items) {
      const pulse = Math.sin(timeNow + item.pulseOffset) * 2.2;
      const r = item.radius + pulse;

      // Złocista lub kolorowa poświata wokół przedmiotu
      ctx.beginPath();
      ctx.arc(item.x, item.y, r + 5, 0, Math.PI * 2);
      if (item.type === 'ECTS') {
        ctx.fillStyle = "rgba(242, 169, 0, 0.3)";
      } else if (item.type === 'COFFEE') {
        ctx.fillStyle = "rgba(245, 158, 11, 0.35)";
      } else {
        ctx.fillStyle = "rgba(0, 75, 135, 0.4)";
      }
      ctx.fill();

      // Ikona przedmiotu
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `${Math.floor(r * 1.55)}px sans-serif`;
      let icon = "📜";
      if (item.type === 'COFFEE') icon = "☕";
      if (item.type === 'SHIELD') icon = "🪪";
      ctx.fillText(icon, item.x, item.y);
    }

    // 5. Rysowanie Profesora (Egzaminatora) - Płynny ruch
    // Cień profesora
    ctx.beginPath();
    ctx.ellipse(professor.x, professor.y + 12, professor.radius, professor.radius * 0.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
    ctx.fill();

    // Pole czujności profesora w trybie pościgu
    if (professor.isChasing) {
      ctx.beginPath();
      ctx.arc(professor.x, professor.y, 230, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(220, 38, 38, 0.2)";
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Efekt zamrożenia (cyber-freeze)
    if (professor.freezeDuration > 0) {
      ctx.beginPath();
      ctx.arc(professor.x, professor.y, professor.radius + 6, 0, Math.PI * 2);
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = "rgba(56, 189, 248, 0.35)";
      ctx.fill();

      ctx.fillStyle = "#38bdf8";
      ctx.font = "bold 13px 'Plus Jakarta Sans', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("❄️ FREEZE", professor.x, professor.y - 25);
    }

    // Ciało profesora
    ctx.beginPath();
    ctx.arc(professor.x, professor.y, professor.radius, 0, Math.PI * 2);
    ctx.fillStyle = professor.isChasing ? "#dc2626" : "#002244";
    ctx.fill();
    ctx.strokeStyle = "#f2a900";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Awatar profesora
    ctx.font = "16px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("👨‍🏫", professor.x, professor.y - 1);

    // Czerwona teczka z poprawkami
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(professor.x + 8, professor.y + 3, 9, 6);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1;
    ctx.strokeRect(professor.x + 8, professor.y + 3, 9, 6);

    // Wykrzyknik czujności nad głową
    if (professor.isChasing && professor.freezeDuration <= 0) {
      ctx.fillStyle = "#ef4444";
      ctx.font = "bold 16px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText("!", professor.x, professor.y - 24);
    }

    // 6. Rysowanie Gracza (Studenta)
    // Cień studenta
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 11, player.radius, player.radius * 0.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.fill();

    // Tarcza legitymacji studenckiej
    if (player.shieldBuffDuration > 0) {
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.radius + 8, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = "rgba(56, 189, 248, 0.22)";
      ctx.fill();
    }

    // Sylwetka studenta
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
    ctx.fillStyle = player.speedBuffDuration > 0 ? "#f2a900" : "#004b87";
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Awatar studenta
    ctx.font = "15px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("🧑‍🎓", player.x, player.y - 1);

    // 7. Rysowanie cząsteczek eksplozji Artylerii
    for (const p of blastParticles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 8. Efekty Atmosferyczne Pogody Gemini na Canvasie
    const weatherClock = performance.now() * 0.002;
    if (currentWeather === 'rain') {
      ctx.fillStyle = "rgba(7, 25, 48, 0.24)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.strokeStyle = "rgba(125, 211, 252, 0.62)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (const drop of raindrops) {
        ctx.moveTo(drop.x, drop.y);
        ctx.lineTo(drop.x - drop.len * 0.25, drop.y + drop.len);
      }
      ctx.stroke();
    } else if (currentWeather === 'sunny') {
      const sunGrad = ctx.createLinearGradient(canvas.width, 0, 220, canvas.height);
      sunGrad.addColorStop(0, "rgba(251, 191, 36, 0.24)");
      sunGrad.addColorStop(0.55, "rgba(251, 191, 36, 0.08)");
      sunGrad.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      for (const m of sunMotes) {
        const alpha = 0.25 + 0.25 * Math.sin(weatherClock + m.phase);
        ctx.fillStyle = `rgba(253, 224, 71, ${alpha})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (currentWeather === 'snow') {
      ctx.fillStyle = "rgba(186, 230, 253, 0.12)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = "rgba(240, 249, 255, 0.85)";
      for (const flake of snowflakes) {
        ctx.beginPath();
        ctx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (currentWeather === 'night') {
      // Nocne zakuwanie w bibliotece pod osłoną gwiazd
      ctx.fillStyle = "rgba(2, 6, 23, 0.52)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Ciepłe światło lampki do nauki w Bibliotece (Budynek C)
      const libGlow = ctx.createRadialGradient(130, 410, 15, 130, 410, 175);
      libGlow.addColorStop(0, "rgba(251, 191, 36, 0.26)");
      libGlow.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = libGlow;
      ctx.fillRect(0, 270, 280, 270);

      // Latarka / poświata wokół studenta
      const playerGlow = ctx.createRadialGradient(player.x, player.y, 12, player.x, player.y, 145);
      playerGlow.addColorStop(0, "rgba(199, 210, 254, 0.22)");
      playerGlow.addColorStop(1, "rgba(199, 210, 254, 0)");
      ctx.fillStyle = playerGlow;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 145, 0, Math.PI * 2);
      ctx.fill();

      // Migoczące gwiazdy na niebie kampusu
      for (const s of nightStars) {
        const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(weatherClock * 1.4 + s.phase));
        ctx.fillStyle = `rgba(224, 231, 255, ${twinkle})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (currentWeather === 'cloudy') {
      for (const c of cloudShadows) {
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, c.w / 2, c.h / 2, 0, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(148, 163, 184, 0.08)";
        ctx.fill();
      }
    }

    ctx.restore(); // Przywrócenie transformacji ekranu (screen shake)

    // Ekran pauzy
    if (gameState === 'PAUSED') {
      ctx.fillStyle = "rgba(10, 17, 40, 0.75)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = "#ffc740";
      ctx.font = "bold 26px 'Plus Jakarta Sans', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("PAUZA", canvas.width / 2, canvas.height / 2 - 12);

      ctx.fillStyle = "#f8fafc";
      ctx.font = "13px 'Plus Jakarta Sans', sans-serif";
      ctx.fillText("Wciśnij P lub ESC aby kontynuować", canvas.width / 2, canvas.height / 2 + 20);
    }
  }

  // --- Główna Pętla Gry ---
  function gameLoop(currentTimestamp) {
    const dt = Math.min((currentTimestamp - lastFrameTime) / 1000, 0.1);
    lastFrameTime = currentTimestamp;

    update(dt);
    render();

    requestAnimationFrame(gameLoop);
  }

  // Uruchomienie pętli gry
  requestAnimationFrame(gameLoop);
})();
