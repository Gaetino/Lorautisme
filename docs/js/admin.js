import { h, link, button, field, check, textInput, fileInput, select, data, intro, safeURL, download,
  confirmation, status, announce, site, root } from "./dom.js";
import { newsCard, sortedNews } from "./news.js";
import { eventCard, sortedEvents } from "./agenda.js";
import { resourceCard } from "./resources.js";

const common = [
  ["id", "Identifiant du lien", "slug", true], ["title", "Titre", "text", true],
  ["category", "Catégorie", "text", true]
];
const visual = [["image", "Chemin de l’image", "local"], ["imageAlt", "Description de l’image", "text"]];
const demonstration = ["demo", "Marquer comme démonstration", "checkbox"];
const schemas = {
  news: { label: "Actualités", name: "une actualité", preview: newsCard, order: sortedNews, fields: [...common,
    ["date", "Date de publication", "date", true], ["summary", "Résumé", "textarea", true],
    ["body", "Article complet", "textarea", true], ...visual, ["url", "Lien complémentaire", "url"],
    ["linkLabel", "Intitulé du lien", "text"], demonstration] },
  events: { label: "Événements", name: "un événement", preview: item => eventCard(item), order: sortedEvents, fields: [...common,
    ["description", "Description", "textarea", true], ["location", "Lieu", "text"], ["practical", "Informations pratiques", "textarea"],
    ...visual, ["url", "Lien de réservation ou d’information", "url"], demonstration] },
  resources: { label: "Ressources", name: "une ressource", preview: resourceCard, order: items => items, fields: [...common,
    ["description", "Description", "textarea", true], ["url", "Lien ou chemin du document", "url", true],
    ["download", "Téléchargement local", "checkbox"], demonstration] }
};

function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function parseEventDate(value) {
  if (typeof value !== "string" || !validDate(value.slice(0, 10))) return null;
  if (value.length === 10) return { day: value, time: "", offset: "+01:00" };
  const match = value.match(/^(.{10})T([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?(Z|[+-](?:0\d|1[0-4]):[0-5]\d)$/);
  if (!match || !Number.isFinite(Date.parse(value))) return null;
  return { day: match[1], time: match[2] + ":" + match[3] + (match[4] ? ":" + match[4] : ""),
    offset: match[5] === "Z" ? "+00:00" : match[5] };
}

function errorsFor(kind, entries) {
  if (!Array.isArray(entries) || entries.length > 2000) return ["Le fichier doit contenir une liste de 2 000 contenus au maximum."];
  const issues = [];
  const ids = new Set();
  for (const [index, item] of entries.entries()) {
    const context = "Ligne " + (index + 1) + " · ";
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      issues.push(context + "contenu invalide.");
      continue;
    }
    for (const [key, label, type, required] of schemas[kind].fields) {
      const value = item[key];
      if (type === "checkbox") {
        if (value !== undefined && typeof value !== "boolean") issues.push(context + label + " doit être vrai ou faux.");
        continue;
      }
      if (value == null || value === "" || (typeof value === "string" && !value.trim())) {
        if (required) issues.push(context + label + " obligatoire.");
        continue;
      }
      if (typeof value !== "string" || value.length > (type === "textarea" ? 30000 : 2000)) {
        issues.push(context + label + " invalide.");
        continue;
      }
      const valid = type === "slug" ? /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= 90
        : type === "date" ? validDate(value)
        : type === "local" || type === "url" ? safeURL(value, { local: type === "local" || (kind === "resources" && item.download) })
        : true;
      if (!valid) issues.push(context + label + " invalide.");
    }
    if (ids.has(item.id)) issues.push(context + "cet identifiant existe déjà.");
    if (item.id) ids.add(item.id);
    if (item.image && (typeof item.imageAlt !== "string" || !item.imageAlt.trim())) issues.push(context + "décrivez l’image.");
    if (kind === "events") {
      const start = parseEventDate(item.start);
      const end = item.end ? parseEventDate(item.end) : null;
      if (!start) issues.push(context + "début de l’événement invalide.");
      if (item.end && !end) issues.push(context + "fin de l’événement invalide.");
      if (start && end && (Boolean(start.time) !== Boolean(end.time) || Date.parse(item.end) < Date.parse(item.start) ||
        (start.time && Date.parse(item.end) === Date.parse(item.start)))) {
        issues.push(context + "vérifiez que les deux dates utilisent le même format et que la fin suit le début.");
      }
    }
  }
  return issues;
}

function parisOffset(day, time) {
  const [year, month, date] = day.split("-").map(Number);
  const [hours, minutes] = time.split(":").map(Number);
  const approximate = Date.UTC(year, month - 1, date, hours - 1, minutes);
  const format = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", timeZoneName: "longOffset" });
  const read = instant => format.formatToParts(instant).find(part => part.type === "timeZoneName").value.slice(-6);
  const estimate = read(approximate);
  const actual = read(new Date(day + "T" + time + estimate));
  const local = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hourCycle: "h23", hour: "2-digit", minute: "2-digit" });
  if (local.format(new Date(day + "T" + time + actual)) !== time.slice(0, 5)) {
    throw new Error("Cette heure locale n’existe pas en raison du changement d’heure.");
  }
  return actual;
}

function dateFields(prefix, label, existing, required) {
  const value = parseEventDate(existing);
  return h("fieldset", { class: "stack edit-row" }, h("legend", {}, label),
    field("Date " + label.toLowerCase(), textInput(value?.day || "", { name: prefix + "Date", type: "date", required })),
    field("Heure " + label.toLowerCase() + " (facultative, heure de France)",
      textInput(value?.time || "", { name: prefix + "Time", type: "time", step: "1" })));
}

function readEventTime(values, key, original) {
  const day = values.get(key + "Date");
  const time = values.get(key + "Time");
  if (!day && time) throw new Error("Ajoutez une date à chaque heure indiquée.");
  if (!time) return day;
  const parsed = parseEventDate(original);
  if (parsed && parsed.day === day && parsed.time.slice(0, 5) === time.slice(0, 5) &&
    (parsed.time.slice(6) || "00") === (time.slice(6) || "00")) return original;
  return day + "T" + time + parisOffset(day, time);
}

function inputFor([key, label, type, required], value) {
  if (type === "checkbox") return check(label, value, key);
  const attrs = { name: key, required, maxlength: type === "textarea" ? 30000 : type === "slug" ? 90 : 2000 };
  const control = type === "textarea" ? h("textarea", { ...attrs, rows: key === "body" ? 7 : 3 }, value || "") :
    textInput(value || "", { ...attrs, type: type === "date" ? "date" : "text",
      pattern: type === "slug" ? "[a-z0-9]+(?:-[a-z0-9]+)*" : null,
      placeholder: type === "slug" ? "exemple-de-titre" : key === "image" ? "assets/images/mon-image.webp" : null });
  return field(label + (required ? " *" : ""), control);
}

const slug = value => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()
  .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 89).replace(/-$/, "");

export async function adminPage(main) {
  main.append(intro("Administration locale", "Préparez les contenus et exportez les fichiers JSON pour les publier dans GitHub."));
  const kinds = Object.keys(schemas);
  const current = {};
  await Promise.all(kinds.map(async kind => {
    try {
      current[kind] = await data(kind);
    } catch {
      current[kind] = null;
    }
  }));

  const kindControl = select("Type de contenu", kinds.map(value => ({ value, label: schemas[value].label })), "news");
  const editor = h("div", { class: "stack" });
  const preview = h("div", { class: "stack" });
  const directory = h("div", { class: "stack" });
  const feedback = status();
  const file = fileInput(".json,application/json");
  let kind = "news";
  let editing = null;
  const changed = new Set();

  function presentErrors(issues) {
    announce(feedback, issues.slice(0, 8).join(" ") + (issues.length > 8 ? " D’autres erreurs sont présentes." : ""), true);
  }
  function renderDirectory() {
    const entries = current[kind];
    if (!Array.isArray(entries)) {
      directory.replaceChildren(h("p", { class: "notice" }, "Le fichier d’origine est indisponible. Importez une copie pour travailler sur ces contenus."));
      return;
    }
    directory.replaceChildren(h("h2", {}, schemas[kind].label),
      entries.length ? h("div", { class: "stack" }, schemas[kind].order(entries).map(item =>
        h("article", { class: "card" },
          h("h3", {}, item.title), h("p", { class: "meta" }, item.category),
          h("div", { class: "cluster" },
            button("Modifier", () => openEditor(item, true), "btn secondary", { "aria-label": "Modifier " + item.title }),
            button("Prévisualiser", () => showPreview(item), "btn secondary", { "aria-label": "Prévisualiser " + item.title }),
            button("Supprimer", () => confirmation("Le contenu sera retiré du prochain fichier exporté.", "Supprimer", () => {
              current[kind] = current[kind].filter(entry => entry.id !== item.id);
              changed.add(kind);
              if (editing?.id === item.id) openEditor();
              preview.replaceChildren();
              renderDirectory();
              announce(feedback, "Contenu retiré de la liste locale.");
            }), "btn danger", { "aria-label": "Supprimer " + item.title }))
        ))) : h("p", { class: "muted" }, "Aucun contenu dans ce fichier."));
  }
  function showPreview(item) {
    const title = h("h2", { tabindex: "-1" }, "Aperçu");
    preview.replaceChildren(title, schemas[kind].preview(item));
    if (kind === "news") preview.append(h("p", { class: "article-body" }, item.body));
    title.focus();
  }

  function openEditor(item = null, focus = false) {
    editing = item;
    preview.replaceChildren();
    editor.replaceChildren();
    if (!Array.isArray(current[kind])) return;
    const heading = h("h2", { tabindex: "-1" }, item ? "Modifier " + schemas[kind].name : "Ajouter " + schemas[kind].name);
    const form = h("form", { class: "card stack", novalidate: false },
      schemas[kind].fields.map(spec => inputFor(spec, item?.[spec[0]])),
      kind === "events" && [dateFields("start", "Début", item?.start, true), dateFields("end", "Fin", item?.end, false)],
      h("div", { class: "cluster" },
        h("button", { type: "submit", class: "btn", value: "save" }, "Enregistrer dans la liste"),
        h("button", { type: "submit", class: "btn secondary", value: "preview" }, "Prévisualiser la saisie"),
        item && button("Nouvelle saisie", () => openEditor(null, true))));
    const id = form.elements.namedItem("id");
    const title = form.elements.namedItem("title");
    if (!item) {
      title.addEventListener("blur", () => {
        if (id.value) return;
        const base = slug(title.value);
        let generated = base;
        let suffix = 1;
        while (generated && current[kind].some(entry => entry.id === generated)) generated = base.slice(0, 82).replace(/-$/, "") + "-" + ++suffix;
        id.value = generated;
      });
    }
    form.addEventListener("submit", event => {
      event.preventDefault();
      const values = new FormData(form);
      const record = { ...item };
      for (const [key, , type] of schemas[kind].fields) {
        if (type === "checkbox") {
          if (values.has(key)) record[key] = true;
          else delete record[key];
        } else {
          const value = values.get(key).trim();
          if (value) record[key] = value;
          else delete record[key];
        }
      }
      try {
        if (kind === "events") {
          record.start = readEventTime(values, "start", item?.start);
          const end = readEventTime(values, "end", item?.end);
          if (end) record.end = end; else delete record.end;
        }
      } catch (error) {
        announce(feedback, error.message, true);
        return;
      }
      const updated = item ? current[kind].map(entry => entry.id === item.id ? record : entry) : [...current[kind], record];
      const issues = errorsFor(kind, updated);
      if (issues.length) return presentErrors(issues);
      if (event.submitter.value === "preview") return showPreview(record);
      current[kind] = updated;
      changed.add(kind);
      renderDirectory();
      openEditor(record, true);
      announce(feedback, "Contenu enregistré dans la liste locale. Exportez le fichier pour le conserver.");
    });
    editor.append(heading, form);
    if (focus) heading.focus();
  }

  async function importFile() {
    const selected = file.files[0];
    const type = kind;
    if (!selected) return announce(feedback, "Choisissez un fichier JSON.", true);
    if (selected.size > 5 * 1024 * 1024) return announce(feedback, "Le fichier dépasse 5 Mo.", true);
    try {
      const contents = JSON.parse(await selected.text());
      if (kind !== type) return;
      const issues = errorsFor(type, contents);
      if (issues.length) return presentErrors(issues);
      confirmation("La liste en cours sera remplacée dans cette session.", "Importer", () => {
        current[type] = contents;
        changed.add(type);
        file.value = "";
        renderDirectory();
        openEditor();
        announce(feedback, "Fichier importé.");
      });
    } catch {
      announce(feedback, "Impossible de lire ce fichier JSON.", true);
    }
  }
  function exportFile() {
    const issues = errorsFor(kind, current[kind]);
    if (issues.length) return presentErrors(issues);
    download(JSON.stringify(current[kind], null, 2) + "\n", kind + ".json", "application/json");
    changed.delete(kind);
    announce(feedback, "Fichier " + kind + ".json exporté.");
  }
  window.addEventListener("beforeunload", event => {
    if (changed.size) { event.preventDefault(); event.returnValue = true; }
  });
  kindControl.addEventListener("change", () => {
    kind = kindControl.value;
    file.value = "";
    announce(feedback, "");
    renderDirectory();
    openEditor();
  });
  main.append(h("div", { class: "section wrap stack" },
    h("p", { class: "notice" }, "Le travail se fait dans cette session du navigateur. Après export, remplacez le fichier correspondant dans docs/data avec GitHub, puis publiez vos modifications."),
    h("div", { class: "card" }, field("Type de contenu", kindControl),
      field("Importer un fichier JSON existant", file),
      h("div", { class: "cluster" }, button("Importer le fichier", importFile), button("Exporter le fichier JSON", exportFile, "btn"))),
    feedback, preview,
    h("div", { class: "grid grid-2" }, directory, editor)));
  renderDirectory();
  openEditor();
}
