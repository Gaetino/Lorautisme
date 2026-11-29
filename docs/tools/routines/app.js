import { h, field, link, button, check, status, announce, site } from "../../js/dom.js";
import { toolFrame, glyph, glyphSelect, labelInput, editorForm, makeId, moveItem, rowActions,
  prepareImage, imageFileField, loadState, saveState } from "../../js/toolkit.js";
import { countdown } from "../../js/countdown.js";
import "./model.js";

export function render(main) {
  const surface = toolFrame(main, "routines", "Choisis une routine, puis avance une étape à la fois.");
  let settings = loadState("routines");
  let { routines } = settings;
  const settingsPath = "tools/routines/reglages.html";
  let chosenId = "";
  let index = 0;
  let clock;
  const child = h("div", { class: "stack" });
  const edit = h("div", { class: "stack" });
  const feedback = status();

  function renderChild(focus = false) {
    clock?.dispose();
    clock = null;
    const routine = routines.find(item => item.id === chosenId);
    let content;
    if (!routine) {
      content = h("section", { class: "stack", "aria-label": "Choisir une routine" },
        routines.length ? h("div", { class: "grid child-grid" }, routines.map(item =>
          button([glyph("📋", ""), h("span", {}, item.label)], () => {
            chosenId = item.id;
            index = 0;
            renderChild(true);
          }, "child-button"))) : h("p", { class: "notice" }, "Ajoute une routine dans les réglages pour les parents."));
    } else {
      const another = button("Choisir une autre routine", () => {
        chosenId = "";
        renderChild(true);
      }, "btn secondary");
      const current = routine.steps[index];
      const next = routine.steps[index + 1];
      const heading = h("h2", { tabindex: "-1", "data-routine-focus": current ? null : "" }, routine.label);
      if (!current) {
        content = h("section", { class: "tool-card center stack" }, heading, glyph("🌿"),
          h("p", { class: "big-words" }, routine.steps.length ? "Routine terminée" : "Cette routine n’a pas encore d’étapes."),
          h("div", { class: "cluster" }, another,
            routine.steps.length > 0 && button("Recommencer", () => { index = 0; renderChild(true); }, "btn")));
      } else {
        clock = current.duration ? countdown({ seconds: current.duration, compact: true, sound: settings.timerSound }) : null;
        const currentCard = h("div", { class: "tool-card stack center current-card" },
          h("h3", { tabindex: "-1", "data-routine-focus": "" }, "Maintenant", h("span", { class: "sr-only" }, " · " + current.label)), current.image ? h("img", { class: "tool-image", src: current.image, alt: "" }) : glyph(current.icon),
          h("p", { class: "big-words" }, current.label), clock?.node,
          button("Étape terminée", () => { index++; renderChild(true); }, "btn"));
        const nextCard = h("div", { class: "tool-card stack center next-card" },
          h("h3", {}, "Après"), next ? (next.image ? h("img", { class: "tool-image", src: next.image, alt: "" }) : glyph(next.icon)) : glyph("🌿"),
          h("p", { class: "big-words" }, next?.label || "Fin de la routine"));
        content = h("section", { class: "stack" },
          h("div", { class: "center stack" }, heading, h("p", { class: "muted" }, "Étape " + (index + 1) + " sur " + routine.steps.length)),
          h("div", { class: "grid grid-2" }, currentCard, nextCard), h("div", {}, another));
      }
    }
    child.replaceChildren(content);
    if (focus) (child.querySelector("[data-routine-focus]") || child.querySelector("button"))?.focus();
  }

  function save(next, openId, stepId) {
    const updated = { ...settings, routines: next };
    if (!saveState("routines", updated, feedback)) return false;
    settings = updated;
    routines = next;
    if (!routines.some(item => item.id === chosenId)) chosenId = "";
    index = 0;
    renderChild();
    renderEditor(openId, stepId);
    edit.querySelector("[data-editor-target]")?.focus();
    return true;
  }

  function updateRoutine(routine, changes, stepId) {
    return save(routines.map(item => item.id === routine.id ? { ...item, ...changes } : item), routine.id, stepId);
  }

  function stepForm(routine, step = null) {
    const at = routine.steps.indexOf(step);
    const actions = step ? rowActions(step.label, routine.steps, at,
      direction => updateRoutine(routine, { steps: moveItem(routine.steps, at, direction) }, step.id),
      () => updateRoutine(routine, { steps: routine.steps.filter(item => item.id !== step.id) })) : [];
    return editorForm(async values => {
      try {
        const image = await prepareImage(values.get("image"));
        const entry = {
          id: step?.id || makeId(), label: values.get("label").trim(), icon: values.get("icon"),
          image: image ?? (values.has("clearImage") ? "" : step?.image || ""),
          duration: step?.duration ?? null
        };
        const steps = step ? routine.steps.map(item => item.id === step.id ? entry : item) : [...routine.steps, entry];
        updateRoutine(routine, { steps }, entry.id);
      } catch (error) {
        announce(feedback, error.message || "Impossible de lire cette image.", true);
      }
    }, [
      field("Texte de l’étape", labelInput(step?.label || "")),
      field("Pictogramme", glyphSelect("Pictogramme de l’étape", step?.icon || "☀️")),
      step?.image && h("img", { class: "tool-image", src: step.image, alt: "Image de cette étape" }),
      imageFileField("image"),
      step?.image && check("Retirer l’image actuelle", false, "clearImage")
    ], actions, step ? "Enregistrer l’étape" : "Ajouter l’étape");
  }

  function routineEditor(routine, openId, stepId) {
    const at = routines.indexOf(routine);
    const actions = rowActions(routine.label, routines, at,
      direction => save(moveItem(routines, at, direction), routine.id),
      () => save(routines.filter(item => item.id !== routine.id)));
    return h("details", { open: openId === routine.id },
      h("summary", { "data-editor-target": openId === routine.id && !stepId ? "" : null }, routine.label),
      h("div", { class: "stack" },
        editorForm(values => updateRoutine(routine, { label: values.get("label").trim() }),
          [field("Nom de la routine", labelInput(routine.label))], actions, "Enregistrer la routine"),
        ...routine.steps.map(step => h("details", { open: step.id === stepId && openId === routine.id },
          h("summary", { "data-editor-target": step.id === stepId && openId === routine.id ? "" : null }, step.label),
          stepForm(routine, step))),
        h("details", {}, h("summary", {}, "Nouvelle étape"), stepForm(routine)),
        h("div", {}, link("Régler les minuteurs de cette routine", site(settingsPath + "?routine=" + encodeURIComponent(routine.id)), "btn secondary"))));
  }

  function renderEditor(openId, stepId) {
    edit.replaceChildren(...routines.map(item => routineEditor(item, openId, stepId)),
      h("details", {}, h("summary", {}, "Nouvelle routine"), editorForm(values => {
        const id = makeId();
        save([...routines, { id, label: values.get("label").trim(), steps: [] }], id);
      }, [field("Nom de la nouvelle routine", labelInput(""))], [], "Créer la routine")));
  }

  surface.append(child, h("div", { class: "parent-panel" }, link("Régler les minuteurs des routines", site(settingsPath), "btn secondary")), h("details", { class: "parent-panel" }, h("summary", {}, "Réglages des routines pour les parents"),
    h("div", { class: "stack" }, feedback, edit)));
  renderChild();
  renderEditor();
  window.addEventListener("pageshow", event => {
    if (!event.persisted) return;
    const updated = loadState("routines");
    if (JSON.stringify(updated) === JSON.stringify(settings)) return;
    settings = updated;
    routines = updated.routines;
    chosenId = "";
    index = 0;
    renderChild();
    renderEditor();
  });
}
