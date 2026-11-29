import { h, button, field, check, textInput, announce, status } from "../../js/dom.js";
import { toolFrame, durationInput, glyph, glyphSelect, labelInput, editorForm, makeId, moveItem, rowActions, loadState, saveState } from "../../js/toolkit.js";
import { countdown } from "../../js/countdown.js";
import "./model.js";

const presets = [30, 60, 120, 300, 600, 900, 1200, 1800];
const presetLabel = seconds => seconds < 60 ? seconds + " s" : seconds / 60 + " min";

export function render(main) {
  const surface = toolFrame(main, "timer", "Choisis une durée, puis démarre le timer.");
  let settings = loadState("timer");
  let activity = null;
  let clock;
  const clockArea = h("div", { class: "stack center" });
  const activityArea = h("div", { class: "grid child-grid" });
  const feedback = status();
  const editor = h("div", { class: "stack" });
  const customValue = durationInput(settings.duration, true);
  const presetButtons = presets.map(duration => button(presetLabel(duration), () => choose(duration)));
  const presetPanel = h("div", { class: "cluster preset-list", role: "group", "aria-label": "Durées prédéfinies" }, presetButtons);

  function save(next, report = false) {
    if (saveState("timer", next, feedback)) {
      settings = next;
      if (!report) announce(feedback, "");
      return true;
    }
    return false;
  }
  function choose(duration, nextActivity = null) {
    if (!save({ ...settings, duration })) return;
    activity = nextActivity;
    customValue.value = duration;
    drawClock();
  }
  function drawClock() {
    clock?.dispose();
    clock = countdown({ ...settings, seconds: settings.duration, color: activity?.color || settings.color,
      onControlsHidden: hidden => { for (const element of [presetPanel, custom, activitiesPanel, preferencesPanel]) element.hidden = hidden; } });
    clockArea.replaceChildren(activity && h("div", { class: "cluster" }, glyph(activity.icon, "icon"),
      h("strong", {}, activity.label)) || "", clock.node);
    for (const [index, control] of presetButtons.entries()) {
      control.setAttribute("aria-pressed", String(!activity && presets[index] === settings.duration));
    }
  }
  function saveActivities(activities, openId) {
    const current = activities.find(item => item.id === activity?.id) || null;
    if (!save({ ...settings, activities, duration: current?.duration ?? settings.duration }, true)) return;
    activity = current;
    customValue.value = settings.duration;
    drawActivities();
    drawEditors(openId);
    (editor.querySelector("[open] > summary") || editor.querySelector("summary"))?.focus();
    drawClock();
  }
  function drawActivities() {
    activityArea.replaceChildren(...settings.activities.map(item =>
      button([glyph(item.icon, ""), h("span", {}, item.label)], () => choose(item.duration, item), "child-button")));
  }
  function activityForm(item = null) {
    const { activities } = settings;
    const index = activities.indexOf(item);
    const useColor = check("Utiliser cette couleur", !!item?.color, "useColor");
    const actions = item ? rowActions(item.label, activities, index,
      direction => saveActivities(moveItem(activities, index, direction), item.id),
      () => saveActivities(activities.filter(entry => entry.id !== item.id))) : [];
    return editorForm(values => {
      const entry = { id: item?.id || makeId(), label: values.get("label").trim(), icon: values.get("icon"),
        duration: Number(values.get("duration")), color: values.has("useColor") ? values.get("color") : "" };
      saveActivities(item ? activities.map(old => old.id === item.id ? entry : old) : [...activities, entry], entry.id);
    }, [
      field("Activité", labelInput(item?.label || "")), field("Pictogramme", glyphSelect("Pictogramme de l’activité", item?.icon || "⏱️")),
      field("Durée (secondes)", durationInput(item?.duration || 120, true)),
      h("div", { class: "cluster" }, useColor, field("Couleur", textInput(item?.color || settings.color, { type: "color", name: "color" })))
    ], actions, item ? "Enregistrer l’activité" : "Ajouter l’activité");
  }
  function drawEditors(openId) {
    editor.replaceChildren(h("h3", {}, "Activités enregistrées"),
      ...settings.activities.map(item => h("details", { open: item.id === openId }, h("summary", {}, glyph(item.icon, "summary-glyph"), " " + item.label), activityForm(item))),
      h("details", {}, h("summary", {}, "Nouvelle activité"), activityForm()));
  }
  const settingsForm = editorForm(values => {
    const next = { ...settings, color: values.get("color"), message: values.get("message").trim(),
      showDigits: values.has("digits"), sound: values.has("sound"), hideControls: values.has("hide") };
    if (save(next, true)) drawClock();
  }, [
    field("Couleur du disque", textInput(settings.color, { name: "color", type: "color" })),
    field("Message de fin", labelInput(settings.message, "message")),
    check("Afficher les chiffres", settings.showDigits, "digits"),
    check("Jouer un son doux en fin de timer", settings.sound, "sound"),
    check("Masquer les commandes pendant le décompte", settings.hideControls, "hide")
  ]);
  const custom = h("form", { class: "cluster preset-list", onsubmit: event => {
    event.preventDefault();
    choose(Number(customValue.value));
  } }, field("Durée personnalisée (secondes)", customValue), h("button", { class: "btn secondary" }, "Appliquer"));
  const activitiesPanel = h("section", { class: "stack parent-panel", "aria-label": "Activités" },
    h("h2", {}, "Choisis une activité"), activityArea);
  const preferencesPanel = h("details", { class: "parent-panel" },
    h("summary", {}, "Réglages du timer pour les parents"), h("div", { class: "stack" }, settingsForm, editor));
  surface.append(h("section", { class: "tool-card stack center", "aria-label": "Décompte" }, clockArea, presetPanel, custom),
    feedback, activitiesPanel, preferencesPanel);
  drawClock();
  drawActivities();
  drawEditors();
}
