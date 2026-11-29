import { announce, button, download, field, h, intro, link, select, status } from "./dom.js";
import { attribution, julieAlbum, pictogramCatalog, pictogramImage, pictogramURL, searchPictogram } from "./pictograms.js";

export async function downloadPictograms(main) {
  const entries = (await pictogramCatalog()).filter(item => item.source === "julie");
  const names = [...new Set(entries.map(item => item.category))];
  const search = h("input", { type: "search", placeholder: "Ex. douche, école, cinéma" });
  const filter = select("Thème", [{ value: "", label: "Tous les thèmes" }, ...names.map(value => ({ value, label: value }))]);
  const results = status();
  const feedback = status();
  const grid = h("div", { class: "grid pictogram-downloads" });
  const pageSize = 24;
  let limit = pageSize;

  async function save(item, blackAndWhite, control) {
    control.disabled = true;
    try {
      const url = await pictogramURL(item, blackAndWhite);
      const content = await (await fetch(url)).blob();
      download(content, blackAndWhite ? item.blackAndWhite : item.file, "image/png");
      announce(feedback, "Pictogramme téléchargé.");
    } catch {
      announce(feedback, "Ce pictogramme n’a pas pu être téléchargé. Réessaie dans un instant.", true);
    } finally {
      control.disabled = false;
    }
  }

  function card(item) {
    const actions = h("div", { class: "stack pictogram-actions" });
    for (const variant of item.blackAndWhite ? [false, true] : [false]) {
      const label = variant ? "Noir et blanc" : item.blackAndWhite ? "Couleur" : "Télécharger";
      const control = button(label, () => save(item, variant, control), "btn secondary", {
        "aria-label": "Télécharger « " + item.label + " »" + (item.blackAndWhite ? " · " + label : "")
      });
      actions.append(control);
    }
    return h("article", { class: "card pictogram-tile" }, pictogramImage(item), h("h2", {}, item.label), actions);
  }

  function draw() {
    const filtered = entries.filter(item => (!filter.value || item.category === filter.value) && searchPictogram(item, search.value));
    grid.replaceChildren(...filtered.slice(0, limit).map(card));
    more.hidden = filtered.length <= limit;
    announce(results, filtered.length ? filtered.length + " pictogramme" + (filtered.length > 1 ? "s" : "") : "Aucun pictogramme trouvé.");
  }
  const more = button("Afficher plus de pictogrammes", () => {
    const previous = limit;
    limit += pageSize;
    draw();
    grid.children[previous]?.querySelector("button")?.focus();
  });
  function reset() { limit = pageSize; draw(); }
  search.addEventListener("input", reset);
  filter.addEventListener("change", reset);
  main.append(intro("Pictogrammes à télécharger", "Retrouve les pictogrammes créés par Julie (Studyavecjulie) en collaboration avec Lor’Autisme. Chaque dessin est disponible au format PNG."),
    h("section", { class: "wrap section stack", "aria-label": "Bibliothèque de Julie" },
      h("div", { class: "filter-bar" }, field("Rechercher un pictogramme", search), field("Thème", filter)),
      results, feedback, grid, h("div", {}, more),
      attribution(["julie"]), h("div", {}, link("Consulter les planches originales", julieAlbum, "btn secondary"))));
  draw();
}
