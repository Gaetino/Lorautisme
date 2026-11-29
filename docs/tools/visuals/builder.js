import { h, button, field, link, site, select, textInput, status, announce, confirmation } from "../../js/dom.js";
import { toolFrame, makeId, editorForm, labelInput, loadState, saveState, moveItem } from "../../js/toolkit.js";
import { maximumCards, periods } from "./model.js";
import { visualDocument, outputControls } from "./document.js";
import { attribution, pictogramCatalog, pictogramImage, searchPictogram } from "../../js/pictograms.js";

const descriptions = {
  strip: "Ajoute des pictogrammes dans l’ordre de ton choix, puis imprime ta frise.",
  day: "Place les activités de ta journée dans les différents moments. Tu peux ajouter une heure."
};
const pageSize = 32;

export async function renderBuilder(main, kind) {
  const entries = await pictogramCatalog();
  const pictograms = new Map(entries.map(item => [item.key, item]));
  const plan = kind === "day";
  const frame = toolFrame(main, plan ? "planning" : "frise", descriptions[kind]);
  const feedback = status();
  let state = loadState("visuals");
  const board = () => state[kind];
  const preview = h("div", { class: "visual-print-area stack" });
  const title = labelInput(board().title);
  const library = h("div", { class: "visual-library" });
  const search = h("input", { type: "search", placeholder: "Ex. école, repas, dormir" });
  const categories = [...new Set(entries.map(item => item.category))].sort((a, b) => a.localeCompare(b, "fr"));
  const category = select("Catégorie", [{ value: "", label: "Toutes les catégories" },
    ...categories.map(value => ({ value, label: value }))]);
  const period = select("Moment de la journée", periods, periods[0].value);
  const matches = status();
  let limit = pageSize;

  function documentData() {
    return { title: board().title, groups: plan ? periods.map(({ value, label }) => ({
      label, cards: board().cards.filter(card => card.period === value)
    })) : [{ label: "", cards: board().cards }] };
  }

  const output = outputControls(preview, documentData, pictograms);
  const clear = button(plan ? "Vider le planning" : "Vider la frise", () => {
    confirmation("Tous les pictogrammes de ce support seront retirés.", "Vider le support", () => save({ ...board(), cards: [] }));
  }, "btn quiet");

  function focusCard(id, action = "edit") {
    preview.querySelector('[data-card-id="' + id + '"] [data-action="' + action + '"]:not(:disabled)')?.focus();
  }

  function save(next) {
    // Relire l’autre support pour conserver ses changements dans un autre onglet.
    const updated = { ...loadState("visuals"), [kind]: next };
    if (!saveState("visuals", updated, feedback)) return false;
    state = updated;
    draw();
    return true;
  }

  function editCard(card) {
    const title = h("h2", { id: "edit-visual-title" }, "Modifier le pictogramme");
    const editError = status();
    const dialog = h("dialog", { class: "dialog", "aria-labelledby": "edit-visual-title" });
    const caption = labelInput(card.label);
    const picto = select("Pictogramme", entries.map(item => ({ value: item.key, label: item.toolLabel || item.label })), card.picto);
    picto.name = "picto";
    const form = editorForm(values => {
      const label = values.get("label").trim();
      if (!label) return announce(editError, "Saisis un texte pour cette carte.", true);
      const updated = { ...card, label, picto: values.get("picto") };
      if (plan) {
        updated.period = values.get("period");
        updated.time = values.get("time");
      }
      if (save({ ...board(), cards: board().cards.map(item => item.id === card.id ? updated : item) })) {
        dialog.close();
      } else {
        announce(editError, "Les réglages n’ont pas pu être enregistrés sur cet appareil.", true);
      }
    }, [
      field("Texte de la carte", caption), field("Pictogramme", picto),
      plan && field("Moment de la journée", (() => {
        const control = select("Moment de la journée", periods, card.period);
        control.name = "period";
        return control;
      })()),
      plan && field("Heure facultative", textInput(card.time, { type: "time", name: "time" })),
      editError
    ], [button("Annuler", () => dialog.close())]);
    dialog.addEventListener("close", () => {
      dialog.remove();
      focusCard(card.id);
    }, { once: true });
    dialog.append(title, form);
    frame.append(dialog);
    dialog.showModal();
    caption.focus();
  }

  function moveCard(group, index, direction) {
    const moved = moveItem(group, index, direction);
    const ids = new Set(group.map(card => card.id));
    let cursor = 0;
    if (save({ ...board(), cards: board().cards.map(card => ids.has(card.id) ? moved[cursor++] : card) })) {
      const card = group[index];
      const action = direction === -1 ? "earlier" : "later";
      if (preview.querySelector('[data-card-id="' + card.id + '"] [data-action="' + action + '"]:not(:disabled)')) {
        focusCard(card.id, action);
      } else focusCard(card.id);
    }
  }

  function cardControls(card, group, index) {
    const attrs = (action, label) => ({ "data-action": action, "aria-label": label + " « " + card.label + " »" });
    return h("div", { class: "visual-card-controls screen-only" },
      button("Modifier", () => editCard(card), "btn secondary", attrs("edit", "Modifier")),
      button("Avancer", () => moveCard(group, index, -1), "btn quiet",
        { ...attrs("earlier", "Avancer"), disabled: !index }),
      button("Reculer", () => moveCard(group, index, 1), "btn quiet",
        { ...attrs("later", "Reculer"), disabled: index === group.length - 1 }),
      button("Retirer", () => {
        const cards = board().cards.filter(item => item.id !== card.id);
        if (!save({ ...board(), cards })) return;
        const neighbour = group[index + 1] || group[index - 1];
        if (neighbour) focusCard(neighbour.id);
        else search.focus();
      }, "btn quiet", attrs("remove", "Retirer")));
  }

  function draw() {
    const { title, groups } = documentData();
    preview.replaceChildren(visualDocument(title, groups, pictograms, cardControls));
    output.refresh();
    clear.hidden = !board().cards.length;
  }

  function add(item) {
    if (board().cards.length >= maximumCards) {
      announce(matches, "Le support peut contenir jusqu’à " + maximumCards + " cartes.", true);
      return;
    }
    const card = { id: makeId(), picto: item.key, label: item.toolLabel || item.label };
    if (plan) Object.assign(card, { period: period.value, time: "" });
    if (save({ ...board(), cards: [...board().cards, card] })) {
      announce(matches, item.label + " ajouté" + (plan ? " · " + period.selectedOptions[0].label : "") + ".");
    } else {
      announce(matches, "Les réglages n’ont pas pu être enregistrés sur cet appareil.", true);
    }
  }

  function drawLibrary() {
    const filtered = entries.filter(item => (!category.value || item.category === category.value) &&
      searchPictogram(item, search.value));
    library.replaceChildren(...filtered.slice(0, limit).map(item => {
      const label = item.toolLabel || item.label;
      return button([pictogramImage(item), h("span", {}, label)], () => add(item), "child-button visual-choice",
        { "aria-label": "Ajouter « " + label + " »" });
    }));
    more.hidden = filtered.length <= limit;
    announce(matches, filtered.length ? filtered.length + (filtered.length === 1 ? " pictogramme" : " pictogrammes") : "Aucun pictogramme trouvé.");
  }
  const more = button("Afficher plus de pictogrammes", () => {
    const previous = limit;
    limit += pageSize;
    drawLibrary();
    library.children[previous]?.focus();
  });
  function resetLibrary() { limit = pageSize; drawLibrary(); }
  search.addEventListener("input", resetLibrary);
  category.addEventListener("change", resetLibrary);
  title.addEventListener("change", () => {
    const value = title.value.trim();
    if (!value || !save({ ...board(), title: value })) title.value = board().title;
    else title.value = value;
  });

  frame.append(h("section", { class: "tool-card stack screen-only", "aria-label": "Personnaliser le titre" },
    field(plan ? "Titre du planning" : "Titre de la frise", title), h("div", {}, clear), feedback),
    preview, output.controls,
    h("section", { class: "tool-card stack screen-only visual-picker", "aria-label": "Bibliothèque de pictogrammes" },
      h("h2", {}, "Ajouter un pictogramme"),
      h("div", { class: "visual-filters" }, field("Rechercher un pictogramme", search), field("Catégorie", category),
        plan && field("Moment de la journée", period)),
      matches, library, h("div", {}, more), attribution(["julie", "arasaac"]),
      h("div", {}, link("Télécharger les pictogrammes de Julie", site("pictogrammes.html"), "btn secondary"))));
  draw();
  drawLibrary();
}
