import { h, field, button, status, announce } from "../../js/dom.js";
import { toolFrame, glyph, glyphSelect, durationInput, labelInput, editorForm, loadState, saveState } from "../../js/toolkit.js";
import { countdown } from "../../js/countdown.js";
import "./model.js";

export function render(main) {
  const surface = toolFrame(main, "now-next", "Regarde ce que tu fais maintenant, puis ce qui vient après.");
  let settings = loadState("now-next");
  let clock;
  const display = h("div", { class: "stack" });
  const edit = h("div", { class: "stack" });
  const feedback = status();

  function save(next) {
    if (!saveState("now-next", next, feedback)) return false;
    settings = next;
    draw();
    drawEditor();
    return true;
  }

  function draw() {
    clock?.dispose();
    clock = settings.duration ? countdown({ seconds: settings.duration, compact: true }) : null;
    display.replaceChildren(h("div", { class: "grid grid-2" },
      h("section", { class: "tool-card stack center current-card" },
        h("h2", { tabindex: "-1", "data-current": "" }, "Maintenant"), glyph(settings.current.icon),
        h("p", { class: "big-words" }, settings.current.label), clock?.node,
        settings.next && button("Passer à la suivante", () => {
          if (save({ current: settings.next, next: null, duration: null })) display.querySelector("[data-current]").focus();
          else announce(feedback, "L’activité n’a pas pu être enregistrée.", true);
        }, "btn")),
      h("section", { class: "tool-card stack center next-card" },
        h("h2", {}, "Après"), glyph(settings.next?.icon || "🌿"),
        h("p", { class: "big-words" }, settings.next?.label || "Aucune activité prévue"))));
  }

  function drawEditor() {
    const nextIcon = glyphSelect("Pictogramme après", settings.next?.icon || "🌿");
    nextIcon.name = "nextIcon";
    const nextLabel = labelInput(settings.next?.label || "", "next");
    nextLabel.required = false;
    edit.replaceChildren(editorForm(values => {
      const label = values.get("next").trim();
      if (save({
        current: { label: values.get("label").trim(), icon: values.get("icon") },
        next: label ? { label, icon: values.get("nextIcon") } : null,
        duration: values.get("duration") ? Number(values.get("duration")) : null
      })) edit.querySelector("input")?.focus();
    }, [
      field("Texte de l’activité actuelle", labelInput(settings.current.label)),
      field("Pictogramme maintenant", glyphSelect("Pictogramme maintenant", settings.current.icon)),
      field("Durée facultative (secondes)", durationInput(settings.duration)),
      field("Texte de l’activité suivante", nextLabel),
      field("Pictogramme après", nextIcon)
    ]));
  }
  surface.append(display, feedback, h("details", { class: "parent-panel" },
    h("summary", {}, "Réglages des cartes pour les parents"), edit));
  draw();
  drawEditor();
}
