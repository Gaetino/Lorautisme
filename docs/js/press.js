import { data, h, intro, link, safeURL, section } from "./dom.js";

const day = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "UTC" });

export function pressCard(item) {
  const url = safeURL(item.url);
  const date = item.dateLabel || day.format(new Date(item.date + "T12:00:00Z"));
  return h("article", { class: "card" },
    h("span", { class: "tag" }, item.kind),
    h("p", { class: "meta" }, item.media, " · ", h("time", { datetime: item.date }, date)),
    h("h3", {}, item.title),
    h("p", { class: "muted" }, item.description),
    url && h("div", {}, link(item.cta || "Lire la publication", url, "btn secondary")));
}

export const sortedPress = items => [...items].sort((a, b) => b.date.localeCompare(a.date));

export async function pressPage(main) {
  main.append(intro("Revue de presse", "Articles, reportages et publications qui parlent de Lor’Autisme et de ses actions."));
  const articles = sortedPress(await data("press"));
  main.append(section("Publications", h("div", { class: "grid grid-3" }, articles.map(pressCard))));
}
