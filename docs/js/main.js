import { data, h, intro, link, site } from "./dom.js";
import { shell, fallback, homepage, associationPage, contactPage, toolsPage, legalPage, privacyPage } from "./pages.js";
import { newsPage, articlePage } from "./news.js";
import { agendaPage } from "./agenda.js";
import { resourcesPage } from "./resources.js";
import { pressPage } from "./press.js";
import { loadToolPictograms } from "./toolkit.js";

const routes = {
  index: homepage, association: associationPage, contact: contactPage, outils: toolsPage,
  mentions: legalPage, confidentialite: privacyPage, actualites: newsPage, article: articlePage,
  agenda: agendaPage, ressources: resourcesPage, presse: pressPage,
  pictogrammes: async main => (await import("./download-pictograms.js")).downloadPictograms(main),
  admin: async main => (await import("./admin.js")).adminPage(main),
  timer: async main => (await import("../tools/timer/app.js")).render(main),
  routines: async main => (await import("../tools/routines/app.js")).render(main),
  "routines-settings": async main => (await import("../tools/routines/settings.js")).render(main),
  frise: async main => (await import("../tools/visuals/builder.js")).renderBuilder(main, "strip"),
  planning: async main => (await import("../tools/visuals/builder.js")).renderBuilder(main, "day"),
  scenarios: async main => (await import("../tools/visuals/scenarios.js")).renderScenarios(main),
  "now-next": async main => (await import("../tools/now-next/app.js")).render(main),
  emotions: async main => (await import("../tools/emotions/app.js")).render(main)
};

const current = document.body.dataset.page;
const main = document.querySelector("main");
const config = await data("config").then(value => ({ ...fallback, ...value })).catch(() => fallback);
shell(current, config);
try {
  if (["timer", "routines", "now-next", "emotions"].includes(current)) await loadToolPictograms();
  await routes[current](main, config);
} catch (error) {
  console.error(error);
  main.replaceChildren(intro("Contenu momentanément indisponible", "Vous pouvez réessayer ou revenir à l’accueil."),
    h("div", { class: "section wrap" }, link("Accueil", site(), "btn")));
}

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register(site("sw.js")).catch(error => console.warn("Cache hors connexion indisponible.", error));
}
