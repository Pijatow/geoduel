(() => {
  if (typeof Neutralino !== "undefined") {
    Neutralino.init();
    Neutralino.events.on("windowClose", () => Neutralino.app.exit());
  }

  const { startingBlocks, players } = window.GAME_CONFIG;
  const SHAPES = window.SHAPES;
  const QUESTIONS = window.QUESTIONS;
  const SHAPE_KEYS = Object.keys(SHAPES);

  const EMBLEM_SVG = [
    `<svg viewBox="0 0 40 40" aria-hidden="true">
      <polyline points="11,9 23,20 11,31" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="square" />
      <polyline points="20,9 32,20 20,31" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="square" />
    </svg>`,
    `<svg viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="12" fill="none" stroke="currentColor" stroke-width="3.5" stroke-dasharray="14 6" />
      <circle cx="20" cy="20" r="4.5" fill="currentColor" />
    </svg>`
  ];

  // Minimal synthesized Web Audio retro sounds (zero external assets)
  const Sound = (() => {
    let ctx = null;
    let muted = false;

    function getCtx() {
      if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) ctx = new AudioCtx();
      }
      if (ctx && ctx.state === "suspended") ctx.resume();
      return ctx;
    }

    function tone(freq, duration, type = "triangle", gainVal = 0.08, delay = 0) {
      if (muted) return;
      try {
        const c = getCtx();
        if (!c) return;
        const now = c.currentTime + delay;
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(gainVal, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
        osc.connect(gain);
        gain.connect(c.destination);
        osc.start(now);
        osc.stop(now + duration);
      } catch (_) {}
    }

    return {
      toggle() {
        muted = !muted;
        return muted;
      },
      good() {
        tone(523.25, 0.11, "triangle", 0.09, 0);
        tone(659.25, 0.15, "triangle", 0.09, 0.08);
      },
      bad() {
        tone(210, 0.14, "sawtooth", 0.07, 0);
        tone(145, 0.22, "sawtooth", 0.07, 0.1);
      },
      finish() {
        tone(392, 0.14, "triangle", 0.09, 0);
        tone(523.25, 0.14, "triangle", 0.09, 0.12);
        tone(659.25, 0.3, "triangle", 0.1, 0.24);
      }
    };
  })();

  // DOM References
  const dom = {
    hud: [document.getElementById("hud-p1"), document.getElementById("hud-p2")],
    bars: [document.getElementById("bar-p1"), document.getElementById("bar-p2")],
    pips: document.getElementById("progress-pips"),
    muteBtn: document.getElementById("mute-btn"),
    arena: document.getElementById("arena"),
    panes: [document.getElementById("pane-0"), document.getElementById("pane-1")],
    waitHistory: [
      document.getElementById("wait-history-0"),
      document.getElementById("wait-history-1")
    ],
    stakes: [document.getElementById("stakes-0"), document.getElementById("stakes-1")],
    questions: [document.getElementById("question-0"), document.getElementById("question-1")],
    judges: [document.getElementById("judge-0"), document.getElementById("judge-1")],
    shapes: [document.getElementById("shapes-0"), document.getElementById("shapes-1")],
    summarySheet: document.getElementById("summary-sheet"),
    summaryInner: document.getElementById("summary-inner")
  };

  // Game State
  let state = {
    phase: "TURN_ACTIVE", // TURN_ACTIVE | RESOLVING | GAME_OVER
    activePlayer: 0,
    questionIndex: 0,
    scores: [startingBlocks, startingBlocks],
    history: [], // { questionIndex, player, correct, points, scoresAfter: [p0, p1] }
    isKO: false
  };

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function renderInitialBars() {
    for (let p = 0; p < 2; p++) {
      dom.bars[p].innerHTML = "";
      for (let i = 0; i < state.scores[p]; i++) {
        const block = document.createElement("span");
        block.className = "block";
        dom.bars[p].appendChild(block);
      }
    }
  }

  function animateBarDelta(playerIdx, delta) {
    const track = dom.bars[playerIdx];
    if (delta > 0) {
      for (let i = 0; i < delta; i++) {
        setTimeout(() => {
          const block = document.createElement("span");
          block.className = "block is-adding";
          track.appendChild(block);
        }, i * 48);
      }
    } else if (delta < 0) {
      const blocks = Array.from(track.querySelectorAll(".block:not(.is-removing)"));
      const removeCount = Math.min(Math.abs(delta), blocks.length);
      const targets = blocks.slice(blocks.length - removeCount);

      targets.forEach((b) => b.classList.add("is-ghost"));
      setTimeout(() => {
        targets.forEach((b) => b.classList.add("is-removing"));
      }, 270);
      setTimeout(() => {
        targets.forEach((b) => b.remove());
      }, 520);
    }
  }

  function renderProgressPips() {
    dom.pips.innerHTML = "";
    QUESTIONS.forEach((_, idx) => {
      const pip = document.createElement("span");
      pip.className = "pip";
      const record = state.history.find((h) => h.questionIndex === idx);
      if (record) {
        pip.classList.add(record.correct ? "is-done-good" : "is-done-bad");
      } else if (idx === state.questionIndex && state.phase !== "GAME_OVER") {
        pip.classList.add("is-current");
      }
      dom.pips.appendChild(pip);
    });
  }

  function renderWaitHistory() {
    for (let p = 0; p < 2; p++) {
      dom.waitHistory[p].innerHTML = "";
      state.history
        .filter((h) => h.player === p)
        .forEach((h) => {
          const dot = document.createElement("span");
          dot.className = `wait-dot ${h.correct ? "is-good" : "is-bad"}`;
          dom.waitHistory[p].appendChild(dot);
        });
    }
  }

  function renderTurn() {
    const p = state.activePlayer;
    const other = p === 0 ? 1 : 0;
    const q = QUESTIONS[state.questionIndex];

    // HUD turn glow
    dom.hud[p].classList.add("is-turn");
    dom.hud[other].classList.remove("is-turn");

    // Dynamic split-screen swap
    dom.panes[p].classList.add("is-active");
    dom.panes[p].classList.remove("is-waiting");
    dom.panes[other].classList.add("is-waiting");
    dom.panes[other].classList.remove("is-active");

    // Reset judge indicator
    dom.judges[p].classList.remove("is-good", "is-bad");

    // Render stake mini-blocks (zero text)
    dom.stakes[p].innerHTML = "";
    for (let i = 0; i < q.points; i++) {
      const pip = document.createElement("span");
      pip.className = "stake-pip";
      pip.style.animationDelay = `${i * 45}ms`;
      dom.stakes[p].appendChild(pip);
    }

    // Question text
    dom.questions[p].textContent = q.text;

    // 4 shuffled empty clickable SVG shapes
    dom.shapes[p].innerHTML = "";
    const order = shuffle(SHAPE_KEYS);
    order.forEach((shapeId) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "shape-btn";
      btn.dataset.shape = shapeId;
      btn.innerHTML = SHAPES[shapeId].svg;
      btn.addEventListener("click", () => handleAnswer(shapeId, btn));
      dom.shapes[p].appendChild(btn);
    });

    renderProgressPips();
    renderWaitHistory();
    state.phase = "TURN_ACTIVE";
  }

  function handleAnswer(chosenShape, clickedBtn) {
    if (state.phase !== "TURN_ACTIVE") return;
    state.phase = "RESOLVING";

    const p = state.activePlayer;
    const q = QUESTIONS[state.questionIndex];
    const isCorrect = chosenShape === q.answer;
    const buttons = Array.from(dom.shapes[p].querySelectorAll(".shape-btn"));

    buttons.forEach((btn) => {
      btn.disabled = true;
      if (btn.dataset.shape === q.answer) {
        btn.classList.add("is-correct");
      } else if (btn === clickedBtn && !isCorrect) {
        btn.classList.add("is-wrong");
      } else {
        btn.classList.add("is-dim");
      }
    });

    dom.judges[p].classList.add(isCorrect ? "is-good" : "is-bad");

    const oldScore = state.scores[p];
    const newScore = isCorrect
      ? oldScore + q.points
      : Math.max(0, oldScore - q.points);
    const actualDelta = newScore - oldScore;
    state.scores[p] = newScore;

    animateBarDelta(p, actualDelta);
    if (isCorrect) Sound.good();
    else Sound.bad();

    state.history.push({
      questionIndex: state.questionIndex,
      player: p,
      correct: isCorrect,
      points: q.points,
      scoresAfter: [state.scores[0], state.scores[1]]
    });

    renderProgressPips();
    renderWaitHistory();

    const hitKO = newScore === 0;
    const outOfQuestions = state.questionIndex + 1 >= QUESTIONS.length;

    setTimeout(() => {
      if (hitKO || outOfQuestions) {
        state.isKO = hitKO;
        endGame();
      } else {
        state.questionIndex += 1;
        state.activePlayer = p === 0 ? 1 : 0;
        renderTurn();
      }
    }, 1050);
  }

  function buildMomentumSVG() {
    const pointsP1 = [startingBlocks];
    const pointsP2 = [startingBlocks];
    state.history.forEach((h) => {
      pointsP1.push(h.scoresAfter[0]);
      pointsP2.push(h.scoresAfter[1]);
    });

    const maxScore = Math.max(startingBlocks + 5, ...pointsP1, ...pointsP2);
    const w = 720;
    const h = 170;
    const padX = 28;
    const padY = 20;
    const steps = Math.max(1, pointsP1.length - 1);

    const xAt = (i) => padX + (i / steps) * (w - padX * 2);
    const yAt = (v) => h - padY - (v / maxScore) * (h - padY * 2);

    const poly = (arr) => arr.map((v, i) => `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(" ");
    const dots = (arr, color) =>
      arr
        .map(
          (v, i) =>
            `<circle cx="${xAt(i).toFixed(1)}" cy="${yAt(v).toFixed(1)}" r="4.5" fill="${color}" stroke="#10131a" stroke-width="2" />`
        )
        .join("");

    const startY = yAt(startingBlocks).toFixed(1);
    const zeroY = yAt(0).toFixed(1);

    return `
      <svg class="summary-chart" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <line x1="${padX}" y1="${startY}" x2="${w - padX}" y2="${startY}" stroke="#2a3346" stroke-dasharray="5 5" stroke-width="1.5" />
        <line x1="${padX}" y1="${zeroY}" x2="${w - padX}" y2="${zeroY}" stroke="#262e3d" stroke-width="1.5" />
        <polyline points="${poly(pointsP1)}" fill="none" stroke="${players[0].color}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" />
        <polyline points="${poly(pointsP2)}" fill="none" stroke="${players[1].color}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round" />
        ${dots(pointsP1, players[0].color)}
        ${dots(pointsP2, players[1].color)}
      </svg>
    `;
  }

  function endGame() {
    state.phase = "GAME_OVER";
    Sound.finish();
    dom.arena.classList.add("is-dimmed");

    const [s0, s1] = state.scores;
    const isDraw = s0 === s1;
    const winnerIdx = s0 > s1 ? 0 : 1;
    const winnerColor = isDraw ? "#eef2f8" : players[winnerIdx].color;

    const crownSVG = isDraw
      ? ""
      : `<svg class="summary-crown" viewBox="0 0 48 34" style="color:${winnerColor}" aria-hidden="true">
           <polygon points="4,28 8,8 18,18 24,4 30,18 40,8 44,28" fill="currentColor" />
         </svg>`;

    const badgeContent = isDraw
      ? `<svg viewBox="0 0 40 40" aria-hidden="true">
           <line x1="9" y1="15" x2="31" y2="15" stroke="currentColor" stroke-width="4" stroke-linecap="round" />
           <line x1="9" y1="25" x2="31" y2="25" stroke="currentColor" stroke-width="4" stroke-linecap="round" />
         </svg>`
      : EMBLEM_SVG[winnerIdx];

    const renderSummaryRow = (pIdx) => {
      const blocksHTML = Array.from({ length: state.scores[pIdx] })
        .map(() => `<span class="summary-block" style="background:${players[pIdx].color}"></span>`)
        .join("");
      return `
        <div class="summary-bar-row" style="color:${players[pIdx].color}">
          ${EMBLEM_SVG[pIdx]}
          <div class="summary-blocks">${blocksHTML}</div>
          <span class="summary-score-num">${state.scores[pIdx]}</span>
        </div>
      `;
    };

    dom.summaryInner.innerHTML = `
      <div class="summary-hero">
        ${crownSVG}
        <div class="summary-winner-badge" style="color:${winnerColor}">
          ${badgeContent}
        </div>
        ${state.isKO ? `<span class="summary-ko-tag">K.O.</span>` : ""}
      </div>

      <div class="summary-bars">
        ${renderSummaryRow(0)}
        ${renderSummaryRow(1)}
      </div>

      <div class="summary-chart-card">
        ${buildMomentumSVG()}
      </div>

      <button class="replay-btn" id="replay-btn" type="button" aria-label="شروع مجدد">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 12a8 8 0 1 1 2.3 5.6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
          <polyline points="4,7 4,12 9,12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>
    `;

    document.getElementById("replay-btn").addEventListener("click", resetGame);

    // Two-step takeover: detach from top bar -> expand to full screen
    dom.summarySheet.setAttribute("aria-hidden", "false");
    dom.summarySheet.classList.add("is-detaching");
    setTimeout(() => {
      dom.summarySheet.classList.add("is-expanded");
    }, 340);
  }

  function resetGame() {
    dom.summarySheet.classList.remove("is-expanded", "is-detaching");
    dom.summarySheet.setAttribute("aria-hidden", "true");
    dom.arena.classList.remove("is-dimmed");

    state = {
      phase: "TURN_ACTIVE",
      activePlayer: 0,
      questionIndex: 0,
      scores: [startingBlocks, startingBlocks],
      history: [],
      isKO: false
    };

    renderInitialBars();
    renderTurn();
  }

  // Mute toggle
  dom.muteBtn.addEventListener("click", () => {
    const isMuted = Sound.toggle();
    dom.muteBtn.classList.toggle("is-muted", isMuted);
    dom.muteBtn.setAttribute("aria-pressed", String(isMuted));
  });
  
  // Keyboard shortcuts: 1-4 answer shapes, M mute, Enter/Space replay
  window.addEventListener("keydown", (e) => {
    if (e.key.toLowerCase() === "m") {
      dom.muteBtn.click();
      return;
    }
    if (state.phase === "GAME_OVER" && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      resetGame();
      return;
    }
    if (state.phase === "TURN_ACTIVE" && ["1", "2", "3", "4"].includes(e.key)) {
      const idx = Number(e.key) - 1;
      const btns = dom.shapes[state.activePlayer].querySelectorAll(".shape-btn");
      if (btns[idx]) btns[idx].click();
    }
  });

  // Boot
  renderInitialBars();
  renderTurn();
})();