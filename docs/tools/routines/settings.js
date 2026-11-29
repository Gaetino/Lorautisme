import { h, link, field, check, textInput, status, announce, site, intro } from "../../js/dom.js";
import { editorForm, loadState, saveState } from "../../js/toolkit.js";
import "./model.js";

const routineURL = "tools/routines/index.html";

function numberField(label, name, value, max) {
  return field(label, textInput(value, { name, type: "number", inputmode: "numeric", min: 0, max, step: 1 }));
}

export function render(main) {
  let settings = loadState("routines");
  const feedback = status();
  const requested = new URLSearchParams(location.search).get("routine");
  const opened = settings.routines.find(routine => routine.id === requested) || settings.routines[0];

  function group(routine) {
    return h("details", { open: routine === opened },
      h("summary", {}, routine.label),
      h("div", { class: "stack" },
        routine.steps.map(step => {
          const base = routine.id + ":" + step.id;
          return h("fieldset", { class: "routine-time edit-row" }, h("legend", {}, step.label),
            numberField("Minutes", base + ":min", step.duration ? Math.floor(step.duration / 60) : "", 1440),
            numberField("Secondes", base + ":sec", step.duration ? step.duration % 60 : "", 59));
        }),
        !routine.steps.length && h("p", { class: "muted" }, "Cette routine n’a pas encore d’étapes.")));
  }

  const form = editorForm(values => {
    const changes = new Map();
    for (const routine of settings.routines) {
      for (const step of routine.steps) {
        const base = routine.id + ":" + step.id;
        if (!values.has(base + ":min")) continue;
        const duration = Number(values.get(base + ":min")) * 60 + Number(values.get(base + ":sec"));
        if (duration > 86400) {
          announce(feedback, "La durée maximale d’une étape est de 24 heures.", true);
          return;
        }
        if ((duration || null) !== step.duration) changes.set(base, duration || null);
      }
    }
    const latest = loadState("routines");
    const merge = routines => routines.map(routine => ({ ...routine, steps: routine.steps.map(step => {
      const base = routine.id + ":" + step.id;
      return changes.has(base) ? { ...step, duration: changes.get(base) } : step;
    }) }));
    const sound = values.has("timerSound");
    const updated = { ...latest, routines: merge(latest.routines), timerSound: sound === settings.timerSound ? latest.timerSound : sound };
    if (saveState("routines", updated, feedback)) settings = { ...settings, routines: merge(settings.routines), timerSound: sound };
  }, [
    check("Jouer un bip doux en fin de minuteur", settings.timerSound, "timerSound"),
    h("p", { class: "muted" }, "Le réglage « Couper tous les sons » de l’espace outils s’applique aussi aux routines."),
    settings.routines.map(group),
    feedback
  ], [], "Enregistrer les durées");

  form.addEventListener("invalid", event => {
    const group = event.target.closest("details");
    if (group) group.open = true;
  }, true);

  main.append(intro("Minuteurs des routines", "Indique une durée par action. Laisse les deux champs vides ou à zéro pour une étape sans minuteur."),
    h("div", { class: "wrap reading section stack" },
      h("div", {}, link("Revenir aux routines", site(routineURL), "btn secondary")), form));
}
