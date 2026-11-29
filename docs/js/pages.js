import { h, link, icon, intro, data, card, safeURL, section, site, button } from "./dom.js";
import { sortedEvents, isPast, eventCard } from "./agenda.js";
import { sortedNews, newsCard } from "./news.js";
import { tools, toolPath } from "./registry.js";
import { settingsPanel } from "./toolkit.js";
import { pressCard, sortedPress } from "./press.js";

export const fallback = {
  name: "Lor’Autisme", logo: "assets/images/logo.webp",
  description: "Soutenir les enfants autistes et leurs familles.",
  tagline: "Parce que personne ne devrait être seul face à l'autisme", contact: {}, socials: [], links: {}, legal: {}
};

export function contactLinks(config) {
  const contact = config.contact || {};
  const email = typeof contact.email === "string" && /^[^\s@?<>]+@[^\s@?<>]+\.[^\s@?<>]+$/.test(contact.email)
    ? "mailto:" + contact.email : null;
  const phone = typeof contact.phone === "string" && /^[+ 0-9().-]+$/.test(contact.phone)
    ? "tel:" + contact.phone.replace(/[^+\d]/g, "") : null;
  return { email, phone };
}

const navItems = [
  ["index", "Accueil", "tone-blue"], ["association", "L’association", "tone-green"],
  ["actualites", "Actualités", "tone-cream"], ["agenda", "Agenda", "tone-blue"],
  ["ressources", "Ressources", "tone-aqua"], ["presse", "Revue de presse", "tone-rose"], ["contact", "Contact", "tone-green"],
  ["outils", "Espace outils", "tone-lavender"]
];

export function shell(page, config) {
  const logo = safeURL(config.logo, { local: true }) || site(fallback.logo);
  const brand = () => link([h("img", { src: logo, alt: "", width: 46, height: 46 }),
    h("span", {}, config.name)], site(), "brand");
  const tool = tools.find(item => item.id === (page === "routines-settings" ? "routines" : page));
  const related = { article: "actualites", pictogrammes: "ressources" };
  const current = tool ? "outils" : related[page] || page;
  const tone = tool?.tone || navItems.find(([id]) => id === current)?.[2];
  if (tone) document.body.classList.add(tone);
  const menu = h("nav", { id: "site-nav", class: "nav", "aria-label": "Navigation principale" },
    navItems.map(([id, label, tone]) => link(label, id === "index" ? site() : site(id + ".html"),
      id === "outils" ? "nav-tools" : tone, { "aria-current": current === id ? "page" : null })));
  const toggle = button("Menu", () => {
    const open = menu.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(open));
    toggle.textContent = open ? "Fermer le menu" : "Menu";
  }, "btn secondary menu-button", { "aria-controls": "site-nav", "aria-expanded": "false" });
  const header = h("div", { class: "wrap header-inner" }, brand(), toggle, menu);
  header.addEventListener("keydown", event => {
    if (event.key === "Escape" && menu.classList.contains("is-open")) {
      toggle.click();
      toggle.focus();
    }
  });
  document.querySelector("#site-header").replaceChildren(header);
  const { email, phone } = contactLinks(config);
  document.querySelector("#site-footer").replaceChildren(h("div", { class: "wrap footer-inner" },
    h("div", { class: "footer-brand" }, brand(), h("p", { class: "muted" }, config.description)),
    h("div", { class: "stack", style: "gap:.1rem" },
      config.contact.city && h("span", {}, config.contact.city),
      email && link(config.contact.email, email), phone && link(config.contact.phone, phone)),
    h("nav", { class: "stack", "aria-label": "Ressources et réseaux sociaux", style: "gap:.1rem" },
      link("Pictogrammes à télécharger", site("pictogrammes.html")),
      ...socialLinks(config)),
    h("nav", { class: "stack", "aria-label": "Informations du site", style: "gap:.1rem" },
      link("Confidentialité", site("confidentialite.html")), link("Mentions légales", site("mentions.html")),
      link("Administration locale", site("admin.html")))));
}

function socialLinks(config, variant) {
  return config.socials.map(item => {
    const url = safeURL(item.url);
    return url && link(item.label, url, variant);
  });
}

const missions = [
  ["Créer du lien", "Des temps d’échange pour les familles, pour partager leurs expériences et sortir de l’isolement.", "☕", "tone-cream"],
  ["Accompagner au quotidien", "Des ressources et des repères concrets pour trouver de l’aide et adapter le quotidien.", "🤝", "tone-green"],
  ["Favoriser l’inclusion", "Des sorties, des ateliers et des actions de sensibilisation autour de l’autisme.", "🌿", "tone-blue"]
];

function toolCards() {
  return h("div", { class: "grid grid-tools" }, tools.map(tool =>
    link([icon(tool.icon), h("h3", {}, tool.title), h("p", { class: "muted" }, tool.description)],
      site(toolPath(tool.id)), "card card-toned tool-link " + tool.tone)));
}

function dataSection(name, transform, render, empty, className) {
  const panel = h("div", { class: className });
  data(name).then(items => {
    const entries = transform(items);
    panel.replaceChildren(...(entries.length ? entries.map(render) : [h("p", { class: "muted" }, empty)]));
  }).catch(() => panel.replaceChildren(h("p", { class: "notice" }, "Ce contenu est momentanément indisponible.")));
  return panel;
}

function homePanel(title, tone, content, ...actions) {
  return h("details", { class: "home-panel " + tone },
    h("summary", {}, h("h2", {}, title)),
    h("div", { class: "home-panel-content stack" }, content,
      actions.length > 0 && h("div", { class: "cluster" }, actions)));
}

export function homepage(main, config) {
  main.append(h("section", { class: "hero" }, h("div", { class: "wrap hero-inner" },
    h("div", { class: "hero-copy stack" },
      h("h1", {}, config.tagline === fallback.tagline
        ? ["Parce que personne ne devrait être seul ", h("em", {}, "face à l'autisme")] : config.tagline),
      h("p", { class: "lead" }, config.description + " Des rencontres et des ressources pour avancer ensemble."),
      h("div", { class: "cluster" },
        link("L’association", site("association.html"), "btn"),
        link("Espace outils", site("outils.html"), "btn secondary"))),
    h("figure", { class: "hero-image" }, h("img", { src: site("assets/images/atelier-creatif.webp"),
      alt: "Enfants et adultes autour d’une table, avec des dessins et des pictogrammes",
      width: 1247, height: 1261, fetchpriority: "high" })))),
    h("section", { class: "wrap home-panels", "aria-label": "Rubriques de l’accueil" },
      homePanel("Ce que nous faisons", "tone-green",
        h("div", { class: "grid grid-3" }, missions.map(args => card(...args)))),
      homePanel("Prochains rendez-vous", "tone-blue",
        dataSection("events", items => sortedEvents(items).filter(item => !isPast(item)).slice(0, 3),
          item => eventCard(item, true), "Aucun événement à venir pour le moment.", "grid grid-3"),
        link("Tout l’agenda", site("agenda.html"), "btn secondary")),
      homePanel("Des outils pour le quotidien", "tone-lavender", toolCards(),
        link("Ouvrir l’espace outils", site("outils.html"), "btn"),
        link("Télécharger des pictogrammes", site("pictogrammes.html"), "btn secondary")),
      homePanel("Dernières actualités", "tone-cream",
        dataSection("news", items => sortedNews(items).slice(0, 3), newsCard,
          "Aucune actualité pour le moment.", "grid grid-3"),
        link("Toutes les actualités", site("actualites.html"), "btn secondary")),
      homePanel("Revue de presse", "tone-rose",
        dataSection("press", items => sortedPress(items).slice(0, 3), pressCard,
          "Les publications seront ajoutées ici.", "grid grid-3"),
        link("Voir la revue de presse", site("presse.html"), "btn secondary")),
      homePanel("Parlons ensemble", "tone-aqua",
        h("p", { class: "muted" }, "Écrivez-nous pour poser une question, proposer une activité ou rejoindre l’association."),
        link("Contacter Lor’Autisme", site("contact.html"), "btn"))));
}

export function associationPage(main, config) {
  const registry = safeURL(config.links.registry);
  const volunteering = safeURL(config.links.volunteering);
  const membership = safeURL(config.links.membership);
  main.append(intro("L’association", config.description),
    section("Notre histoire", h("div", { class: "stack prose" },
      h("p", {}, "Créée en mars 2026 à Longeville-lès-Metz, Lor’Autisme rassemble des parents et des familles concernés par l’autisme et les troubles du neurodéveloppement."),
      h("p", {}, "L’association propose des occasions de se rencontrer et de partager des expériences, et mène des actions de sensibilisation."),
      registry && h("p", {}, link("Consulter la fiche de l’association", registry)))),
    section("Nos missions", h("div", { class: "grid grid-3" }, missions.map(args => card(...args))), { tone: "tone-green" }),
    section("Nos activités", h("div", { class: "grid grid-3" }, [
      card("Rencontres", "Cafés-échanges et moments conviviaux pour parler du quotidien entre familles.", "☕", "tone-cream"),
      card("Sorties", "Pique-niques, découverte d’une ferme et séances Ciné Relax font partie des actions proposées.", "🎬", "tone-blue"),
      card("Ateliers", "Des projets comme l’atelier informatique, ainsi que des supports de sensibilisation pour le collège.", "🖍️", "tone-rose")
    ]), { action: link("Voir l’agenda", site("agenda.html"), "btn secondary") }),
    section("Équipe, bénévoles et partenaires", h("div", { class: "grid grid-2" },
      h("article", { class: "card" }, h("h3", {}, "Participer à la vie de l’association"),
        h("p", {}, "Les familles et les bénévoles peuvent contribuer aux rencontres, à l’organisation des activités ou aux projets de sensibilisation."),
        volunteering && h("div", {}, link("Voir les missions bénévoles", volunteering))),
      h("article", { class: "card" }, h("h3", {}, "Des sorties avec des partenaires locaux"),
        h("p", {}, "Lor’Autisme collabore avec le Kinepolis Saint-Julien-lès-Metz pour des séances Ciné Relax."),
        h("div", {}, link("Voir les organismes dans les ressources", site("ressources.html")))))),
    section("Adhérer à Lor’Autisme", h("p", { class: "prose" },
      "L’adhésion se fait via HelloAsso. Vous y trouverez les modalités et le tarif de l’adhésion en cours."),
    { tone: "tone-aqua", action: membership ? link("Consulter l’adhésion sur HelloAsso", membership, "btn") : link("Contacter l’association", site("contact.html"), "btn") }));
}

export function contactPage(main, config) {
  const { email, phone } = contactLinks(config);
  const { contact } = config;
  const map = safeURL(contact.map);
  main.append(intro("Contact", "Une question, une proposition ou l’envie de rejoindre Lor’Autisme ? Écrivez-nous."),
    h("section", { class: "section wrap grid grid-2", "aria-label": "Coordonnées de Lor’Autisme" },
      h("article", { class: "card card-toned tone-blue" }, icon("✉️"), h("h2", {}, "Nous écrire"),
        email && link(contact.email, email),
        email && h("div", {}, link("Envoyer un e-mail", email, "btn")),
        phone && h("p", {}, "Téléphone · ", link(contact.phone, phone)),
        contact.hours && h("p", {}, contact.hours)),
      h("article", { class: "card card-toned tone-cream" }, icon("📍"), h("h2", {}, "Nous trouver"),
        h("p", {}, "Siège de l’association"),
        h("p", { class: "muted" }, contact.address || contact.city || "Coordonnées à compléter."),
        map && h("div", {}, link("Voir le siège sur la carte", map, "btn secondary")),
        h("div", { class: "cluster" }, socialLinks(config, "btn secondary")))));
}

export function toolsPage(main) {
  main.append(intro("Les outils", "Choisis un outil pour t’aider dans ta journée."),
    h("section", { class: "section wrap stack", "aria-label": "Choisir un outil" },
      toolCards(), h("div", {}, link("Pictogrammes de Julie à télécharger", site("pictogrammes.html"), "btn secondary")), settingsPanel(),
      h("p", { class: "small muted" }, "Ces outils servent de repères au quotidien. Ils peuvent être adaptés à l’enfant et n’ont pas de visée thérapeutique.")));
}

export function privacyPage(main, config) {
  main.append(intro("Confidentialité", "Les réglages personnels restent dans le navigateur de l’appareil."),
    h("div", { class: "section wrap reading stack" },
      h("h2", {}, "Sur cet appareil"),
      h("p", {}, "Les préférences, routines, activités, cartes personnalisées, la frise et le planning sont stockées localement. La sélection d’une émotion ou d’un besoin ne crée aucun historique. Les outils fonctionnent sans compte."),
      h("p", {}, "Vous pouvez importer, exporter ou effacer les réglages depuis l’espace outils. Le navigateur peut effacer les données locales. Un export JSON peut inclure des images personnelles : conservez-le dans un endroit adapté."),
      link("Gérer les réglages des outils", site("outils.html#reglages"), "btn secondary"),
      h("h2", {}, "Navigation et liens externes"),
      h("p", {}, "Le site ne charge ni publicité, ni traceur d’audience. Le cache hors connexion enregistre les fichiers du site. L’hébergeur et les services externes ouverts à votre initiative appliquent leurs propres conditions."),
      contactLinks(config).email && h("p", {}, "Pour une question sur ces informations, ", link("écrivez à Lor’Autisme", contactLinks(config).email), ".")));
}

export function legalPage(main, config) {
  const { legal, contact } = config;
  main.append(intro("Mentions légales", "Informations sur le site de démonstration de Lor’Autisme."),
    h("div", { class: "section wrap reading stack" },
      h("h2", {}, "Éditeur"), h("p", {}, legal.publisher || config.name),
      contact.address && h("p", {}, contact.address),
      legal.siren && h("p", {}, "SIREN " + legal.siren),
      h("p", {}, legal.publicationDirector ? "Direction de la publication · " + legal.publicationDirector : "Direction de la publication à compléter par l’association."),
      contactLinks(config).email && link(contact.email, contactLinks(config).email),
      h("h2", {}, "Hébergement"), h("p", {}, legal.host || "Informations à compléter."),
      h("h2", {}, "Crédits"), h("p", {}, "Logo et affiche de l’apéro échange fournis par Lor’Autisme. Photo d’accueil fournie par l’association."),
      h("p", {}, "Pictogrammes de Julie (Studyavecjulie) en collaboration avec Lor’Autisme. ", link("Voir les pictogrammes de Julie", site("pictogrammes.html")), "."),
      h("p", {}, "Certains pictogrammes complémentaires sont de Sergio Palao pour ", link("ARASAAC", "https://arasaac.org/"),
        " · Gobierno de Aragón · ", link("CC BY-NC-SA 4.0", "https://creativecommons.org/licenses/by-nc-sa/4.0/"), "."),
      h("p", {}, "Les articles d’exemple et les événements fictifs portent la mention Démonstration.")));
}
