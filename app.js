(() => {
  const DATA = window.BRIGHT_DATA;
  const STORAGE_KEY = "bright_sprouts_state_v1";

  // State
  const state = {
    view: "home",
    exploreMode: "abc",
    exploreItems: [],
    exploreIndex: 0,
    numIndex: 0,
    countedSet: new Set(),
    countedRewardGiven: new Set(),
    stars: 0,
    soundEnabled: true,
    quiz: {
      round: 0,
      total: 5,
      score: 0,
      current: null,
      locked: false,
      questions: [],
    },
    draw: {
      color: DATA.drawColors[0],
      size: 14,
      tool: "brush", // "brush" | "eraser" | "stamp"
      stamp: DATA.drawStamps[0],
      drawing: false,
      lastX: 0,
      lastY: 0,
      initialized: false,
    },
  };

  // Load saved state
  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      if (typeof saved.stars === "number" && saved.stars >= 0) {
        state.stars = saved.stars;
      }
      if (typeof saved.soundEnabled === "boolean") {
        state.soundEnabled = saved.soundEnabled;
      }
    } catch (_) {
      // Ignore storage errors in restricted environments
    }
  }

  function saveState() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          stars: state.stars,
          soundEnabled: state.soundEnabled,
        })
      );
    } catch (_) {
      // Ignore storage errors
    }
  }

  // DOM helpers
  const $ = (id) => document.getElementById(id);
  const views = {
    home: $("view-home"),
    explore: $("view-explore"),
    numbers: $("view-numbers"),
    quiz: $("view-quiz"),
    draw: $("view-draw"),
  };

  // Audio Synthesizer (gentle Web Audio tones)
  let audioCtx = null;
  function getAudioCtx() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration = 0.14, type = "sine", volume = 0.12, delay = 0) {
    if (!state.soundEnabled) return;
    const ctx = getAudioCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playPop(step = 0) {
    const base = 380 + Math.min(step, 16) * 26;
    playTone(base, 0.11, "triangle", 0.12);
  }

  function playSuccess() {
    playTone(523.25, 0.16, "triangle", 0.14, 0);
    playTone(659.25, 0.16, "triangle", 0.14, 0.09);
    playTone(783.99, 0.24, "triangle", 0.14, 0.18);
  }

  function playGentleTryAgain() {
    playTone(300, 0.14, "sine", 0.09, 0);
    playTone(255, 0.18, "sine", 0.08, 0.1);
  }

  function playFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => playTone(n, 0.25, "triangle", 0.15, i * 0.1));
  }

  // Speech Synthesis
  function speak(text) {
    if (!state.soundEnabled || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 0.92;
      utter.pitch = 1.1;
      utter.lang = "en-US";
      window.speechSynthesis.speak(utter);
    } catch (_) {
      // Ignore speech errors
    }
  }

  // Toast message
  let toastTimer = null;
  function showToast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 2200);
  }

  // Confetti burst
  const confettiCanvas = $("confetti-canvas");
  const confettiCtx = confettiCanvas.getContext("2d");
  let confettiPieces = [];
  let confettiRaf = null;

  function resizeConfetti() {
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
  }
  window.addEventListener("resize", resizeConfetti);
  resizeConfetti();

  function launchConfetti(count = 42) {
    const colors = ["#ff6b6b", "#ffc93c", "#4dabf7", "#38d9a9", "#9775fa", "#f06595"];
    for (let i = 0; i < count; i++) {
      confettiPieces.push({
        x: window.innerWidth * (0.2 + Math.random() * 0.6),
        y: window.innerHeight * 0.28,
        vx: (Math.random() - 0.5) * 11,
        vy: -Math.random() * 9 - 4,
        size: Math.random() * 9 + 6,
        color: colors[Math.floor(Math.random() * colors.length)],
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.25,
        life: 1,
      });
    }
    if (!confettiRaf) animateConfetti();
  }

  function animateConfetti() {
    confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    confettiPieces = confettiPieces.filter((p) => p.life > 0.02);
    for (const p of confettiPieces) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.28;
      p.rot += p.vrot;
      p.life -= 0.014;

      confettiCtx.save();
      confettiCtx.translate(p.x, p.y);
      confettiCtx.rotate(p.rot);
      confettiCtx.globalAlpha = Math.max(p.life, 0);
      confettiCtx.fillStyle = p.color;
      confettiCtx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
      confettiCtx.restore();
    }
    if (confettiPieces.length > 0) {
      confettiRaf = requestAnimationFrame(animateConfetti);
    } else {
      confettiRaf = null;
      confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    }
  }

  // Stars & Stickers
  function updateStarsUI(animate = false) {
    $("star-count").textContent = state.stars;
    if (animate) {
      const pill = document.querySelector(".star-pill");
      pill.classList.remove("pop");
      void pill.offsetWidth;
      pill.classList.add("pop");
    }

    const shelf = $("sticker-shelf");
    shelf.innerHTML = "";
    DATA.stickers.forEach((st) => {
      const unlocked = state.stars >= st.stars;
      const chip = document.createElement("span");
      chip.className = "sticker-chip" + (unlocked ? " unlocked" : "");
      chip.textContent = unlocked
        ? `${st.icon} ${st.label}`
        : `🔒 ${st.label} (${st.stars}⭐)`;
      shelf.appendChild(chip);
    });
  }

  function addStars(amount, message) {
    const prevUnlocked = DATA.stickers.filter((s) => state.stars >= s.stars).length;
    state.stars += amount;
    saveState();
    updateStarsUI(true);
    const newUnlocked = DATA.stickers.filter((s) => state.stars >= s.stars);
    if (newUnlocked.length > prevUnlocked) {
      const latest = newUnlocked[newUnlocked.length - 1];
      showToast(`🎉 New sticker: ${latest.icon} ${latest.label}!`);
      launchConfetti(55);
    } else if (message) {
      showToast(message);
    }
  }

  // Sound toggle
  function updateSoundUI() {
    const btn = $("sound-toggle");
    btn.textContent = state.soundEnabled ? "🔊" : "🔇";
    btn.setAttribute("aria-label", state.soundEnabled ? "Mute sound" : "Turn sound on");
  }

  $("sound-toggle").addEventListener("click", () => {
    state.soundEnabled = !state.soundEnabled;
    if (!state.soundEnabled && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    saveState();
    updateSoundUI();
    if (state.soundEnabled) {
      playPop(2);
      showToast("Sound is on!");
    } else {
      showToast("Sound is muted");
    }
  });

  // View Switching
  function showView(name) {
    state.view = name;
    Object.entries(views).forEach(([key, el]) => {
      el.classList.toggle("active", key === name);
    });
    $("home-btn").classList.toggle("hidden", name === "home");
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    window.scrollTo({ top: 0, behavior: "smooth" });

    if (name === "draw") {
      initDrawPad();
    }
  }

  $("home-btn").addEventListener("click", () => {
    playPop(0);
    showView("home");
  });

  $("brand-logo").addEventListener("click", () => {
    playPop(0);
    showView("home");
  });
  $("brand-logo").addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      showView("home");
    }
  });

  $("reset-progress-btn").addEventListener("click", () => {
    if (state.stars === 0) {
      showToast("No stars to reset yet!");
      return;
    }
    const ok = window.confirm("Reset all earned stars back to 0?");
    if (!ok) return;
    state.stars = 0;
    state.countedRewardGiven.clear();
    saveState();
    updateStarsUI();
    showToast("Stars reset to 0");
  });

  // Topic buttons
  document.querySelectorAll(".topic-card").forEach((btn) => {
    btn.addEventListener("click", () => {
      playPop(3);
      const target = btn.dataset.target;
      if (target === "numbers") {
        state.numIndex = 0;
        renderNumberView();
        showView("numbers");
      } else if (target === "quiz") {
        startQuiz();
        showView("quiz");
      } else if (target === "draw") {
        showView("draw");
      } else {
        openExplore(target);
      }
    });
  });

  // Helper: shuffle copy
  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  // ============ EXPLORE VIEW (ABCs, Colors, Shapes, Animals) ============
  const MODE_TITLES = {
    abc: "ABC Alphabet",
    colors: "Rainbow Colors",
    shapes: "Fun Shapes",
    animals: "Animal Friends",
  };

  function openExplore(mode) {
    state.exploreMode = mode;
    state.exploreItems = DATA[mode].slice();
    state.exploreIndex = 0;
    $("explore-title").textContent = MODE_TITLES[mode] || "Explore";
    renderExplorePicker();
    renderExploreCard(false);
    showView("explore");
  }

  function getExploreSpeech(item) {
    switch (state.exploreMode) {
      case "abc":
        return `${item.letter}. ${item.letter} is for ${item.word}!`;
      case "colors":
        return `${item.name}! Like ${item.examples}.`;
      case "shapes":
        return `${item.name}. ${item.sides}.`;
      case "animals":
        return `${item.name}! ${item.sound} ${item.fact}`;
      default:
        return "";
    }
  }

  function renderExploreCard(shouldSpeak = true) {
    const items = state.exploreItems;
    const item = items[state.exploreIndex];
    const visual = $("card-visual");
    const main = $("card-main-text");
    const sub = $("card-sub-text");
    const hint = $("card-hint");
    const card = $("flashcard");

    $("explore-progress").textContent = `${state.exploreIndex + 1} / ${items.length}`;

    if (state.exploreMode === "abc") {
      visual.innerHTML = `
        <span class="card-big-letter" style="color:${item.color}">${item.letter}${item.lower}</span>
        <span class="card-big-emoji">${item.emoji}</span>
      `;
      main.textContent = item.word;
      main.style.color = item.color;
      sub.textContent = `${item.letter} is for ${item.word}`;
      hint.textContent = item.hint;
      card.style.borderColor = item.color + "55";
    } else if (state.exploreMode === "colors") {
      const borderTint = item.name === "White" ? "#dee2e6" : item.hex + "66";
      visual.innerHTML = `
        <div class="card-color-blob" style="background:${item.hex};"></div>
        <span class="card-big-emoji">${item.emoji}</span>
      `;
      main.textContent = item.name;
      main.style.color = item.name === "White" || item.name === "Yellow" ? "#2a2d43" : item.hex;
      sub.textContent = item.examples;
      hint.textContent = "Can you spot something this color near you?";
      card.style.borderColor = borderTint;
    } else if (state.exploreMode === "shapes") {
      visual.innerHTML = item.svg;
      main.textContent = item.name;
      main.style.color = item.color;
      sub.textContent = item.sides;
      hint.textContent = `Examples: ${item.example}`;
      card.style.borderColor = item.color + "55";
    } else if (state.exploreMode === "animals") {
      visual.innerHTML = `<span class="card-big-emoji">${item.emoji}</span>`;
      main.textContent = item.name;
      main.style.color = "#1b7a5d";
      sub.textContent = `${item.sound} • Lives in: ${item.habitat}`;
      hint.textContent = item.fact;
      card.style.borderColor = "#51e3b466";
    }

    // Highlight picker chip
    document.querySelectorAll("#picker-strip .picker-chip").forEach((chip, idx) => {
      chip.classList.toggle("active", idx === state.exploreIndex);
    });

    card.classList.remove("pop");
    void card.offsetWidth;
    card.classList.add("pop");

    if (shouldSpeak) {
      speak(getExploreSpeech(item));
    }
  }

  function renderExplorePicker() {
    const strip = $("picker-strip");
    strip.innerHTML = "";
    state.exploreItems.forEach((item, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "picker-chip" + (idx === state.exploreIndex ? " active" : "");
      if (state.exploreMode === "abc") {
        btn.textContent = item.letter;
      } else if (state.exploreMode === "colors") {
        btn.innerHTML = `<span style="display:inline-block;width:18px;height:18px;border-radius:50%;background:${item.hex};border:2px solid rgba(0,0,0,0.12);"></span>`;
        btn.title = item.name;
        btn.setAttribute("aria-label", item.name);
      } else if (state.exploreMode === "shapes") {
        btn.textContent = item.name;
      } else if (state.exploreMode === "animals") {
        btn.textContent = item.emoji;
        btn.title = item.name;
        btn.setAttribute("aria-label", item.name);
      }
      btn.addEventListener("click", () => {
        playPop(idx % 8);
        state.exploreIndex = idx;
        renderExploreCard(true);
      });
      strip.appendChild(btn);
    });
  }

  function stepExplore(delta) {
    const len = state.exploreItems.length;
    state.exploreIndex = (state.exploreIndex + delta + len) % len;
    playPop(delta > 0 ? 4 : 1);
    renderExploreCard(true);
  }

  $("prev-card-btn").addEventListener("click", () => stepExplore(-1));
  $("next-card-btn").addEventListener("click", () => stepExplore(1));
  $("shuffle-btn").addEventListener("click", () => {
    state.exploreItems = shuffleArray(state.exploreItems);
    state.exploreIndex = 0;
    playSuccess();
    renderExplorePicker();
    renderExploreCard(true);
    showToast("Cards mixed up!");
  });

  $("flashcard").addEventListener("click", (e) => {
    if (e.target.closest("#speak-card-btn")) return;
    playPop(5);
    speak(getExploreSpeech(state.exploreItems[state.exploreIndex]));
  });
  $("flashcard").addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      playPop(5);
      speak(getExploreSpeech(state.exploreItems[state.exploreIndex]));
    }
  });
  $("speak-card-btn").addEventListener("click", () => {
    playPop(5);
    speak(getExploreSpeech(state.exploreItems[state.exploreIndex]));
  });

  // ============ NUMBERS COUNTING VIEW ============
  function renderNumberPicker() {
    const strip = $("num-picker-strip");
    strip.innerHTML = "";
    DATA.numbers.forEach((n, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "picker-chip" + (idx === state.numIndex ? " active" : "");
      btn.textContent = n.value;
      btn.addEventListener("click", () => {
        playPop(idx % 10);
        state.numIndex = idx;
        renderNumberView(true);
      });
      strip.appendChild(btn);
    });
  }

  function renderNumberView(shouldSpeak = false) {
    const numObj = DATA.numbers[state.numIndex];
    state.countedSet = new Set();

    $("num-progress").textContent = `${numObj.value} / ${DATA.numbers.length}`;
    $("num-big").textContent = numObj.value;
    $("num-word").textContent = numObj.word;
    $("num-counted").textContent = "Tap each item to count!";

    const grid = $("count-grid");
    grid.innerHTML = "";
    for (let i = 1; i <= numObj.value; i++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "count-item";
      btn.setAttribute("aria-label", `Count item ${i}`);
      btn.innerHTML = `<span class="count-emoji">${numObj.emoji}</span>`;
      btn.addEventListener("click", () => {
        if (state.countedSet.has(i)) {
          playPop(state.countedSet.size);
          return;
        }
        state.countedSet.add(i);
        const currentCount = state.countedSet.size;
        btn.classList.add("counted");
        const badge = document.createElement("span");
        badge.className = "count-badge";
        badge.textContent = currentCount;
        btn.appendChild(badge);

        playPop(currentCount);
        $("num-counted").textContent = `Counted: ${currentCount} of ${numObj.value}`;
        speak(String(currentCount));

        if (currentCount === numObj.value) {
          playSuccess();
          launchConfetti(28);
          $("num-counted").textContent = `Yay! You counted to ${numObj.value}! 🎉`;
          if (!state.countedRewardGiven.has(numObj.value)) {
            state.countedRewardGiven.add(numObj.value);
            addStars(1, `⭐ +1 star for counting to ${numObj.value}!`);
          }
        }
      });
      grid.appendChild(btn);
    }

    renderNumberPicker();
    if (shouldSpeak) {
      speak(`${numObj.value}. ${numObj.word}! Tap to count.`);
    }
  }

  $("num-prev-btn").addEventListener("click", () => {
    state.numIndex = (state.numIndex - 1 + DATA.numbers.length) % DATA.numbers.length;
    playPop(2);
    renderNumberView(true);
  });
  $("num-next-btn").addEventListener("click", () => {
    state.numIndex = (state.numIndex + 1) % DATA.numbers.length;
    playPop(4);
    renderNumberView(true);
  });
  $("num-speak-btn").addEventListener("click", () => {
    const n = DATA.numbers[state.numIndex];
    playPop(3);
    speak(`${n.value}. ${n.word}!`);
  });

  // ============ QUIZ GAME VIEW ============
  function pickRandom(arr, count = 1) {
    return shuffleArray(arr).slice(0, count);
  }

  function makeQuestion() {
    const types = ["abc", "count", "color", "shape", "animal"];
    const type = types[Math.floor(Math.random() * types.length)];

    if (type === "abc") {
      const choices = pickRandom(DATA.abc, 3);
      const target = choices[Math.floor(Math.random() * choices.length)];
      return {
        prompt: `Which letter starts "${target.word}"?`,
        speakText: `Which letter starts the word ${target.word}?`,
        clueHTML: `<span style="font-size:4.2rem">${target.emoji}</span>`,
        answer: target.letter,
        options: choices.map((c) => ({
          id: c.letter,
          html: `<span class="opt-letter" style="color:${c.color}">${c.letter}</span>`,
          label: `Letter ${c.letter}`,
        })),
      };
    }

    if (type === "count") {
      const pool = DATA.numbers.slice(0, 9); // Friendly 1–9 counting
      const choices = pickRandom(pool, 3);
      const target = choices[Math.floor(Math.random() * choices.length)];
      return {
        prompt: `How many ${target.emoji} are there?`,
        speakText: `How many items do you see?`,
        clueHTML: Array.from({ length: target.value }, () => `<span>${target.emoji}</span>`).join(""),
        answer: String(target.value),
        options: choices
          .sort((a, b) => a.value - b.value)
          .map((c) => ({
            id: String(c.value),
            html: `<span class="opt-letter" style="color:#2584d6">${c.value}</span><span>${c.word}</span>`,
            label: `${c.value} ${c.word}`,
          })),
      };
    }

    if (type === "color") {
      const choices = pickRandom(DATA.colors, 3);
      const target = choices[Math.floor(Math.random() * choices.length)];
      return {
        prompt: `Tap the color ${target.name}!`,
        speakText: `Tap the color ${target.name}!`,
        clueHTML: `<span style="font-size:2rem;color:#5f647d;font-family:var(--font-body);font-weight:800;">Hint: ${target.examples.split(",")[0]}</span>`,
        answer: target.name,
        options: choices.map((c) => ({
          id: c.name,
          html: `<span class="opt-swatch" style="background:${c.hex}"></span><span>${c.name}</span>`,
          label: c.name,
        })),
      };
    }

    if (type === "shape") {
      const choices = pickRandom(DATA.shapes, 3);
      const target = choices[Math.floor(Math.random() * choices.length)];
      return {
        prompt: `Which one is a ${target.name}?`,
        speakText: `Which one is a ${target.name}?`,
        clueHTML: `<span style="font-size:1.7rem;color:#5f647d;font-family:var(--font-body);font-weight:800;">${target.sides}</span>`,
        answer: target.name,
        options: choices.map((c) => ({
          id: c.name,
          html: `${c.svg.replace('class="card-shape-svg"', 'style="width:76px;height:76px;"')}`,
          label: c.name,
        })),
      };
    }

    // animal
    const choices = pickRandom(DATA.animals, 3);
    const target = choices[Math.floor(Math.random() * choices.length)];
    return {
      prompt: `Which animal says "${target.sound}"?`,
      speakText: `Which animal says ${target.sound}?`,
      clueHTML: `<span style="font-size:2.1rem;font-family:var(--font-display);color:#1b7a5d;">"${target.sound}"</span>`,
      answer: target.name,
      options: choices.map((c) => ({
        id: c.name,
        html: `<span class="opt-emoji">${c.emoji}</span><span>${c.name}</span>`,
        label: c.name,
      })),
    };
  }

  function startQuiz() {
    state.quiz.round = 0;
    state.quiz.score = 0;
    state.quiz.locked = false;
    state.quiz.questions = Array.from({ length: state.quiz.total }, () => makeQuestion());
    $("quiz-panel").classList.remove("hidden");
    $("quiz-complete").classList.add("hidden");
    renderQuizQuestion();
  }

  function renderQuizQuestion() {
    const q = state.quiz.questions[state.quiz.round];
    state.quiz.current = q;
    state.quiz.locked = false;

    $("quiz-round-pill").textContent = `Round ${state.quiz.round + 1} / ${state.quiz.total}`;
    $("quiz-score-pill").textContent = `Score: ${state.quiz.score}`;
    $("quiz-question").textContent = q.prompt;
    $("quiz-clue").innerHTML = q.clueHTML;
    $("quiz-feedback").textContent = "Tap your answer!";

    const optionsWrap = $("quiz-options");
    optionsWrap.innerHTML = "";
    q.options.forEach((opt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "quiz-opt";
      btn.setAttribute("aria-label", opt.label);
      btn.innerHTML = opt.html;
      btn.addEventListener("click", () => handleQuizAnswer(btn, opt.id));
      optionsWrap.appendChild(btn);
    });

    speak(q.speakText);
  }

  function handleQuizAnswer(btn, chosenId) {
    if (state.quiz.locked) return;
    const q = state.quiz.current;

    if (chosenId === q.answer) {
      state.quiz.locked = true;
      state.quiz.score += 1;
      btn.classList.add("correct");
      document.querySelectorAll("#quiz-options .quiz-opt").forEach((b) => {
        b.disabled = true;
      });
      $("quiz-score-pill").textContent = `Score: ${state.quiz.score}`;
      $("quiz-feedback").textContent = "Awesome! You got it right! 🌟";
      playSuccess();
      launchConfetti(30);
      speak("Awesome job!");

      setTimeout(() => {
        state.quiz.round += 1;
        if (state.quiz.round >= state.quiz.total) {
          finishQuiz();
        } else {
          renderQuizQuestion();
        }
      }, 1150);
    } else {
      btn.classList.add("wrong");
      playGentleTryAgain();
      $("quiz-feedback").textContent = "Nice try! Pick another one! 😊";
      speak("Good try! Try another one.");
      setTimeout(() => btn.classList.remove("wrong"), 500);
    }
  }

  function finishQuiz() {
    $("quiz-panel").classList.add("hidden");
    $("quiz-complete").classList.remove("hidden");

    const score = state.quiz.score;
    $("quiz-complete-title").textContent =
      score === state.quiz.total ? "Superstar Champion!" : "Amazing Job!";
    $("quiz-complete-msg").textContent = `You finished all ${state.quiz.total} rounds and earned ${score} golden stars!`;
    $("complete-stars").textContent = "⭐".repeat(Math.max(1, score));

    addStars(score);
    playFanfare();
    launchConfetti(75);
    speak(`Hooray! You earned ${score} golden stars!`);
  }

  $("quiz-speak-btn").addEventListener("click", () => {
    if (state.quiz.current) {
      playPop(2);
      speak(state.quiz.current.speakText);
    }
  });
  $("quiz-again-btn").addEventListener("click", () => {
    playPop(4);
    startQuiz();
  });
  $("quiz-home-btn").addEventListener("click", () => {
    playPop(0);
    showView("home");
  });

  // ============ DOODLE PAD ============
  const drawCanvas = $("draw-canvas");
  const drawCtx = drawCanvas.getContext("2d");

  function fillCanvasWhite() {
    drawCtx.save();
    drawCtx.fillStyle = "#ffffff";
    drawCtx.fillRect(0, 0, drawCanvas.width, drawCanvas.height);
    drawCtx.restore();
  }

  function initDrawPad() {
    if (state.draw.initialized) return;
    state.draw.initialized = true;
    fillCanvasWhite();

    // Swatches
    const swatchWrap = $("color-swatches");
    swatchWrap.innerHTML = "";
    DATA.drawColors.forEach((hex, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "swatch-btn" + (idx === 0 ? " active" : "");
      btn.style.background = hex;
      btn.setAttribute("aria-label", `Color ${hex}`);
      btn.addEventListener("click", () => {
        state.draw.color = hex;
        state.draw.tool = "brush";
        updateDrawToolUI();
        playPop(idx % 6);
      });
      swatchWrap.appendChild(btn);
    });

    // Brush size & eraser
    document.querySelectorAll(".brush-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.dataset.tool === "eraser") {
          state.draw.tool = "eraser";
        } else {
          state.draw.tool = "brush";
          state.draw.size = Number(btn.dataset.size || 14);
        }
        updateDrawToolUI();
        playPop(2);
      });
    });

    // Stamps
    const stampWrap = $("stamp-palette");
    stampWrap.innerHTML = "";
    DATA.drawStamps.forEach((emoji) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "stamp-btn";
      btn.textContent = emoji;
      btn.addEventListener("click", () => {
        state.draw.tool = "stamp";
        state.draw.stamp = emoji;
        updateDrawToolUI();
        playPop(5);
      });
      stampWrap.appendChild(btn);
    });

    // Pointer drawing
    function getCanvasPoint(e) {
      const rect = drawCanvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * drawCanvas.width,
        y: ((e.clientY - rect.top) / rect.height) * drawCanvas.height,
      };
    }

    drawCanvas.addEventListener("pointerdown", (e) => {
      const pt = getCanvasPoint(e);
      if (state.draw.tool === "stamp") {
        drawCtx.save();
        drawCtx.font = "54px sans-serif";
        drawCtx.textAlign = "center";
        drawCtx.textBaseline = "middle";
        drawCtx.fillText(state.draw.stamp, pt.x, pt.y);
        drawCtx.restore();
        playPop(6);
        return;
      }

      state.draw.drawing = true;
      state.draw.lastX = pt.x;
      state.draw.lastY = pt.y;
      drawCanvas.setPointerCapture(e.pointerId);

      // Draw a dot for single taps
      drawCtx.beginPath();
      drawCtx.fillStyle = state.draw.tool === "eraser" ? "#ffffff" : state.draw.color;
      const r = (state.draw.tool === "eraser" ? Math.max(24, state.draw.size * 2) : state.draw.size) / 2;
      drawCtx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      drawCtx.fill();
    });

    drawCanvas.addEventListener("pointermove", (e) => {
      if (!state.draw.drawing) return;
      const pt = getCanvasPoint(e);
      drawCtx.beginPath();
      drawCtx.moveTo(state.draw.lastX, state.draw.lastY);
      drawCtx.lineTo(pt.x, pt.y);
      drawCtx.lineCap = "round";
      drawCtx.lineJoin = "round";
      drawCtx.strokeStyle = state.draw.tool === "eraser" ? "#ffffff" : state.draw.color;
      drawCtx.lineWidth = state.draw.tool === "eraser" ? Math.max(24, state.draw.size * 2) : state.draw.size;
      drawCtx.stroke();
      state.draw.lastX = pt.x;
      state.draw.lastY = pt.y;
    });

    const stopDraw = () => {
      state.draw.drawing = false;
    };
    drawCanvas.addEventListener("pointerup", stopDraw);
    drawCanvas.addEventListener("pointercancel", stopDraw);
  }

  function updateDrawToolUI() {
    document.querySelectorAll(".swatch-btn").forEach((btn) => {
      btn.classList.toggle(
        "active",
        state.draw.tool === "brush" && btn.getAttribute("aria-label") === `Color ${state.draw.color}`
      );
    });
    document.querySelectorAll(".brush-btn").forEach((btn) => {
      if (btn.dataset.tool === "eraser") {
        btn.classList.toggle("active", state.draw.tool === "eraser");
      } else {
        btn.classList.toggle(
          "active",
          state.draw.tool === "brush" && Number(btn.dataset.size) === state.draw.size
        );
      }
    });
    document.querySelectorAll(".stamp-btn").forEach((btn) => {
      btn.classList.toggle(
        "active",
        state.draw.tool === "stamp" && btn.textContent === state.draw.stamp
      );
    });
  }

  $("draw-clear-btn").addEventListener("click", () => {
    fillCanvasWhite();
    playPop(0);
    showToast("Canvas cleared!");
  });

  $("draw-save-btn").addEventListener("click", () => {
    try {
      const link = document.createElement("a");
      link.download = "my-brightsprouts-doodle.png";
      link.href = drawCanvas.toDataURL("image/png");
      link.click();
      playSuccess();
      showToast("Saved your masterpiece! 🎨");
    } catch (_) {
      showToast("Could not save image in this browser");
    }
  });

  // Keyboard shortcuts
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && state.view !== "home") {
      showView("home");
      return;
    }
    if (state.view === "explore") {
      if (e.key === "ArrowRight") stepExplore(1);
      if (e.key === "ArrowLeft") stepExplore(-1);
    } else if (state.view === "numbers") {
      if (e.key === "ArrowRight") {
        state.numIndex = (state.numIndex + 1) % DATA.numbers.length;
        renderNumberView(true);
      }
      if (e.key === "ArrowLeft") {
        state.numIndex = (state.numIndex - 1 + DATA.numbers.length) % DATA.numbers.length;
        renderNumberView(true);
      }
    }
  });

  // PWA Service Worker & Install Prompt
  let deferredInstallPrompt = null;
  const installBtn = $("install-btn");

  if ("serviceWorker" in navigator && (window.location.protocol === "https:" || window.location.protocol === "http:")) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./service-worker.js").catch(() => {
        // Ignore registration errors in restricted previews
      });
    });
  }

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    installBtn.classList.remove("hidden");
  });

  installBtn.addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;
    playPop(3);
    deferredInstallPrompt.prompt();
    try {
      const choice = await deferredInstallPrompt.userChoice;
      if (choice && choice.outcome === "accepted") {
        showToast("BrightSprouts installed! 🎉");
      }
    } catch (_) {
      // Ignore prompt dismissal errors
    }
    deferredInstallPrompt = null;
    installBtn.classList.add("hidden");
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    installBtn.classList.add("hidden");
    playSuccess();
    showToast("Ready to play from your home screen! 🌱");
  });

  // Support app shortcut deep links (e.g. ?view=quiz)
  function applyInitialShortcut() {
    const params = new URLSearchParams(window.location.search);
    const v = params.get("view");
    if (!v) return;
    if (v === "numbers") {
      state.numIndex = 0;
      renderNumberView();
      showView("numbers");
    } else if (v === "quiz") {
      startQuiz();
      showView("quiz");
    } else if (v === "draw") {
      showView("draw");
    } else if (["abc", "colors", "shapes", "animals"].includes(v)) {
      openExplore(v);
    }
  }

  // Init
  loadState();
  updateStarsUI();
  updateSoundUI();
  applyInitialShortcut();
})();
