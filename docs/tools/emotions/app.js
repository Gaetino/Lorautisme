import { h, button, field, status } from "../../js/dom.js";
import { toolFrame, glyph, glyphSelect, labelInput, editorForm, makeId, moveItem, rowActions, loadState, saveState } from "../../js/toolkit.js";
import "./model.js";

export function render(main) {
  const surface = toolFrame(main, "emotions", "Choisis une carte à montrer à un adulte.");
  let { cards } = loadState("emotions");
  const options = h("div", { class: "grid child-grid" });
  const feedback = status();
  const edit = h("div", { class: "stack" });

  function show(item) {
    const dialog = h("dialog", { class: "dialog", "aria-labelledby": "chosen-emotion" },
      h("div", { class: "stack center" }, glyph(item.icon), h("p", { id: "chosen-emotion", class: "big-words" }, item.label),
        button("Revenir aux cartes", () => dialog.close(), "btn", { autofocus: true })));
    dialog.addEventListener("close", () => dialog.remove(), { once: true });
    (document.fullscreenElement || surface).append(dialog);
    dialog.showModal();
  }

  function drawCards() {
    options.replaceChildren(...(cards.length ? cards.map(item =>
      button([glyph(item.icon, ""), h("span", {}, item.label)], () => show(item), "child-button"))
      : [h("p", { class: "notice" }, "Ajoute une carte dans les réglages pour les parents.")]));
  }

  function save(next, openId) {
    if (!saveState("emotions", { cards: next }, feedback)) return;
    cards = next;
    drawCards();
    drawEditor(openId);
    (edit.querySelector("[data-card-focus]") || edit.querySelector("summary"))?.focus();
  }
  function form(item = null) {
    const index = cards.indexOf(item);
    const actions = item ? rowActions(item.label, cards, index,
      direction => save(moveItem(cards, index, direction), item.id),
      () => save(cards.filter(entry => entry.id !== item.id))) : [];
    return editorForm(values => {
      const entry = { id: item?.id || makeId(), label: values.get("label").trim(), icon: values.get("icon") };
      save(item ? cards.map(old => old.id === item.id ? entry : old) : [...cards, entry], entry.id);
    }, [
      field("Texte de la carte", labelInput(item?.label || "")),
      field("Pictogramme", glyphSelect("Pictogramme de la carte", item?.icon || "💬"))
    ], actions, item ? "Enregistrer la carte" : "Ajouter la carte");
  }
  function drawEditor(openId) {
    edit.replaceChildren(...cards.map(item => h("details", { open: openId === item.id },
      h("summary", { "data-card-focus": openId === item.id ? "" : null }, item.label), form(item))),
    h("details", {}, h("summary", {}, "Nouvelle carte"), form()));
  }
  surface.append(options, h("details", { class: "parent-panel" }, h("summary", {}, "Réglages des cartes pour les parents"),
    h("div", { class: "stack" }, feedback, edit)));
  drawCards();
  drawEditor();
}
