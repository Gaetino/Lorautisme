import { h, link, safeURL, site, data, intro, demo, categoryFilter, field, button, announce, status } from "./dom.js";

export const sortedNews = items => [...items].sort((a, b) => b.date.localeCompare(a.date));
const dateLabel = value => new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "UTC" })
  .format(new Date(value + "T12:00:00Z"));
const articleURL = item => site("article.html?id=" + encodeURIComponent(item.id));

export function newsCard(item) {
  const image = safeURL(item.image, { local: true });
  return h("article", { class: "card" },
    image && h("img", { class: "card-image", src: image, alt: item.imageAlt || "", loading: "lazy" }),
    h("div", { class: "cluster" }, h("span", { class: "tag" }, item.category), demo(item)),
    h("p", { class: "meta" }, h("time", { datetime: item.date }, dateLabel(item.date))),
    h("h3", {}, link(item.title, articleURL(item))),
    h("p", { class: "muted" }, item.summary));
}

export async function newsPage(main) {
  main.append(intro("Actualités", "Retrouvez les nouvelles de l’association, les sorties et les outils à découvrir."));
  const items = sortedNews(await data("news"));
  const category = categoryFilter(items);
  const results = status();
  const grid = h("div", { class: "grid grid-3" });
  function render() {
    const filtered = items.filter(item => !category.value || item.category === category.value);
    grid.replaceChildren(...filtered.map(newsCard));
    announce(results, filtered.length ? filtered.length + (filtered.length > 1 ? " actualités" : " actualité") : "Aucune actualité dans cette catégorie.");
  }
  category.addEventListener("change", render);
  main.append(h("section", { class: "section wrap stack", "aria-label": "Liste des actualités" },
    field("Catégorie", category), results, grid));
  render();
}

export async function articlePage(main) {
  const id = new URL(location.href).searchParams.get("id");
  const item = (await data("news")).find(entry => entry.id === id);
  const back = () => link("Toutes les actualités", site("actualites.html"), "btn secondary");
  if (!item) {
    main.append(intro("Article introuvable", "Retrouvez les articles disponibles dans les actualités."),
      h("div", { class: "wrap section" }, back()));
    return;
  }
  document.title = item.title + " · Lor’Autisme";
  const feedback = status();
  const permalink = h("input", { readonly: true, value: location.href.split("#")[0] });
  const manual = field("Lien direct", permalink);
  manual.hidden = true;
  const image = safeURL(item.image, { local: true });
  const href = safeURL(item.url);
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(permalink.value);
      announce(feedback, "Lien copié.");
    } catch {
      manual.hidden = false;
      permalink.focus();
      permalink.select();
      announce(feedback, "Le lien est sélectionné. Vous pouvez le copier.");
    }
  }
  main.append(intro(item.title, item.summary),
    h("article", { class: "wrap reading stack article" },
      h("div", { class: "cluster" }, h("time", { datetime: item.date }, dateLabel(item.date)),
        h("span", { class: "tag" }, item.category), demo(item)),
      image && h("img", { src: image, alt: item.imageAlt || "" }),
      h("p", { class: "article-body" }, item.body),
      href && h("div", {}, link(item.linkLabel || "En savoir plus", href)),
      h("div", { class: "cluster" }, back(), button("Copier le lien", copyLink)),
      manual, feedback));
}
