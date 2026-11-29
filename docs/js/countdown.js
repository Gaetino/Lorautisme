import { h, button, announce, status } from "./dom.js";
import { loadState, validColor } from "./toolkit.js";

function ring(context) {
  if (!context || context.state !== "running" || loadState("settings").mute) return;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const now = context.currentTime;
  oscillator.type = "sine";
  oscillator.frequency.value = 432;
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(.075, now + .05);
  gain.gain.exponentialRampToValueAtTime(.001, now + .75);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start();
  oscillator.stop(now + .8);
}

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  return String(mins).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");
}

export function countdown({ seconds, color, showDigits = true, sound = false, message = "Temps écoulé.", hideControls = false, compact = false, onControlsHidden }) {
  let duration = seconds * 1000;
  let remaining = duration;
  let deadline = 0;
  let mode = "ready";
  let tick;
  let audio;
  let shownSeconds = -1;
  const number = h("span", { class: "timer-number", hidden: !showDigits });
  const face = h("div", { class: "timer-face" + (compact ? " compact" : ""), role: "timer", "aria-label": "Temps restant", "aria-live": "off" }, number);
  if (validColor(color)) face.style.setProperty("--sector", color);
  const feedback = status();
  const start = button("Démarrer", run, "btn");
  const pause = button("Pause", () => {
    update();
    if (mode !== "running") return;
    clearInterval(tick);
    setMode("paused");
  });
  const reset = button("Réinitialiser", () => restore());
  let controlsRevealed = false;
  const reveal = button("Afficher les commandes", () => {
    controlsRevealed = true;
    syncControls();
    pause.focus();
  }, "btn quiet");
  const commands = h("div", { class: "cluster preset-list" }, start, pause, reset);

  function syncControls() {
    const running = mode === "running";
    start.hidden = running;
    start.textContent = mode === "paused" ? "Reprendre" : mode === "finished" ? "Redémarrer" : "Démarrer";
    pause.hidden = !running;
    reset.disabled = mode === "ready";
    commands.hidden = running && hideControls && !controlsRevealed;
    reveal.hidden = !commands.hidden;
    onControlsHidden?.(commands.hidden);
  }
  function setMode(next) {
    const focused = document.activeElement;
    mode = next;
    syncControls();
    if (focused?.closest("[data-clock]") === node && focused.hidden) {
      (commands.hidden ? reveal : next === "running" ? pause : start).focus();
    }
  }
  function paint() {
    const displayed = Math.ceil(remaining / 1000);
    face.style.setProperty("--remaining", (duration ? (remaining / duration) * 100 : 0) + "%");
    if (displayed !== shownSeconds) {
      shownSeconds = displayed;
      number.textContent = formatTime(displayed);
      face.setAttribute("aria-label", showDigits
        ? "Temps restant · " + Math.floor(displayed / 60) + " min " + displayed % 60 + " s"
        : "Temps restant représenté par le disque");
    }
  }
  function update() {
    if (mode !== "running") return;
    remaining = Math.max(0, deadline - Date.now());
    paint();
    if (remaining === 0) {
      clearInterval(tick);
      setMode("finished");
      feedback.classList.add("clock-finish");
      announce(feedback, message);
      if (sound) ring(audio);
    }
  }
  function run() {
    if (mode === "finished") restore();
    if (sound && !loadState("settings").mute && window.AudioContext) {
      try {
        audio ||= new AudioContext();
        audio.resume().catch(() => {});
      } catch { /* Le signal visuel reste disponible. */ }
    }
    deadline = Date.now() + remaining;
    controlsRevealed = false;
    setMode("running");
    tick = setInterval(update, 100);
    update();
  }
  function restore(nextSeconds) {
    clearInterval(tick);
    if (nextSeconds) duration = nextSeconds * 1000;
    remaining = duration;
    feedback.classList.remove("clock-finish");
    announce(feedback, "");
    setMode("ready");
    paint();
  }
  function dispose() {
    clearInterval(tick);
    document.removeEventListener("visibilitychange", update);
    if (audio) audio.close().catch(() => {});
  }
  const node = h("div", { class: "stack center", "data-clock": "" }, face, commands, reveal, feedback);
  document.addEventListener("visibilitychange", update);
  restore();
  return { node, restore, dispose };
}
