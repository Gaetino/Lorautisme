import { h, link, safeURL, data, intro, demo, categoryFilter, field, status, announce } from "./dom.js";

const normalize = value => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export function resourceCard(item) {
  const href = safeURL(item.url, { local: item.download });
  return h("article", { class: "card" },
    h("div", { class: "cluster" }, h("span", { class: "tag" }, item.category), demo(item)),
    h("h3", {}, item.title), h("p", { class: "muted" }, item.description),
    href && h("div", {}, link(item.download ? "Télécharger le document" : "Consulter la ressource", href, "btn secondary",
      { download: item.download ? "" : null, "aria-label": (item.download ? "Télécharger " : "Consulter ") + item.title })));
}

export async function resourcesPage(main) {
  main.append(intro("Ressources", "Des documents à utiliser en famille et des liens pour vos démarches, vos activités et vos sorties."));
  const items = await data("resources");
  const search = h("input", { type: "search", placeholder: "Ex. routine, MDPH…" });
  const category = categoryFilter(items);
  const results = status();
  const grid = h("div", { class: "grid grid-3" });
  function render() {
    const query = normalize(search.value.trim()).split(/\s+/);
    const filtered = items.filter(item => {
      const text = normalize([item.title, item.description, item.category].join(" "));
      return (!category.value || item.category === category.value) && query.every(term => text.includes(term));
    });
    grid.replaceChildren(...filtered.map(resourceCard));
    announce(results, filtered.length ? filtered.length + (filtered.length > 1 ? " ressources" : " ressource") : "Aucune ressource ne correspond à votre recherche.");
  }
  search.addEventListener("input", render);
  category.addEventListener("change", render);
  main.append(h("section", { class: "section wrap stack", "aria-label": "Rechercher des ressources" },
    h("div", { class: "filter-bar" }, field("Rechercher une ressource", search), field("Catégorie", category)),
    results, grid));
  render();
}
