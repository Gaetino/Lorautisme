import { h, link, button, check, field, fileInput, status, announce, download, confirmation, site, root, select, textInput } from "./dom.js";
import { tools } from "./registry.js";
import { attribution, pictogramCatalog, pictogramImage } from "./pictograms.js";

const keyPrefix = "lorautisme:" + root.pathname + ":";
const schema = 2;
const definitions = new Map();
export const glyphs = ["⏱️", "🪥", "👕", "🧺", "✏️", "🚿", "📚", "🧸", "🌿", "🎒", "🌙", "☀️", "🥣", "🏫", "👟",
  "🍎", "🫗", "🧩", "🙂", "😢", "😠", "😟", "😴", "🔊", "🤝", "⏸️", "🤫", "❔", "💬", "🎵", "🎨", "🚶", "🚽"];

export const validLabel = value => typeof value === "string" && !!value.trim() && value.length <= 90;
export const validId = value => typeof value === "string" && /^[a-z0-9-]{1,70}$/i.test(value);
const julieGlyphs = new Map();
const everydayGlyphs = [
  "dents", "douche", "toilettes", "salle-de-bain-savon", "salle-de-bain-dentifrice",
  "boire", "manger", "boissons-eau", "les-feculents-cereales", "les-fruits-pomme",
  "maison", "la-maison-chambre", "la-maison-lit", "la-maison-jardin",
  "jeux-et-jouets-peluche", "jeux-et-jouets-livre-de-coloriage", "musique", "cyclisme-1",
  "heureux", "triste", "peur", "bruit", "pause", "attendre", "casque-anti-bruit", "cinema"
].map(key => "julie:" + key);
const julieGlyph = value => typeof value === "string" && /^julie:[a-z0-9-]{1,60}$/.test(value);

export async function loadToolPictograms() {
  const items = await pictogramCatalog().catch(() => []);
  for (const item of items) if (item.source === "julie") julieGlyphs.set("julie:" + item.key, item);
}

export const validGlyph = value => glyphs.includes(value) || julieGlyph(value);
export const validColor = value => typeof value === "string" && /^#[a-f0-9]{6}$/i.test(value);
export const validDuration = value => Number.isInteger(value) && value >= 1 && value <= 86400;
export const optionalDuration = value => value === null || validDuration(value);
export const validBoolean = value => typeof value === "boolean";
export const validImage = value => value === "" ||
  (typeof value === "string" && value.length <= 180000 && /^data:image\/webp;base64,[a-z0-9+/]+={0,2}$/i.test(value));
export const uniqueList = (entries, validate, maximum = 35) => Array.isArray(entries) && entries.length <= maximum &&
  entries.every(validate) && new Set(entries.map(entry => entry.id)).size === entries.length;

export const makeId = () => crypto.randomUUID?.() || Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
export const shape = (value, fields) => value !== null && typeof value === "object" && !Array.isArray(value) &&
  Object.entries(fields).every(([name, validate]) => validate(value[name]));

export function defineState(name, initial, validate, upgrade = value => value) {
  definitions.set(name, { initial, validate, upgrade });
}

function storageValue(name) {
  try {
    return JSON.parse(localStorage.getItem(keyPrefix + name));
  } catch {
    return null;
  }
}

export function loadState(name) {
  const { initial, validate, upgrade } = definitions.get(name);
  const saved = storageValue(name);
  return upgrade(structuredClone(validate(saved) ? saved : initial));
}

export function saveState(name, value, feedback) {
  try {
    if (!definitions.get(name).validate(value)) throw new Error("Vérifiez les champs.");
    localStorage.setItem(keyPrefix + name, JSON.stringify(value));
    if (feedback) announce(feedback, "Réglages enregistrés sur cet appareil.");
    return true;
  } catch (error) {
    if (feedback) announce(feedback, error.name === "QuotaExceededError" ? "Espace navigateur insuffisant. Retirez quelques images avant de réessayer." :
      error.name === "SecurityError" ? "Le navigateur empêche l’enregistrement local." : "Réglages non enregistrés. Vérifiez les champs.", true);
    return false;
  }
}

defineState("settings", { mute: false }, value => shape(value, { mute: validBoolean }));

const stateModules = [
  ["timer", () => import("../tools/timer/model.js")],
  ["routines", () => import("../tools/routines/model.js")],
  ["now-next", () => import("../tools/now-next/model.js")],
  ["emotions", () => import("../tools/emotions/model.js")],
  ["visuals", () => import("../tools/visuals/model.js")]
];
async function allStates() {
  await Promise.all(stateModules.map(([, load]) => load()));
  return ["settings", ...stateModules.map(([name]) => name)];
}

export function settingsPanel() {
  const settings = loadState("settings");
  const feedback = status();
  const mute = check("Couper tous les sons", settings.mute);
  const toggle = mute.querySelector("input");
  toggle.addEventListener("change", () => {
    if (!saveState("settings", { mute: toggle.checked }, feedback)) toggle.checked = !toggle.checked;
  });
  const file = fileInput(".json,application/json");
  const load = async () => {
    if (!file.files.length) return announce(feedback, "Choisissez un fichier JSON.", true);
    try {
      const selected = file.files[0];
      if (selected.size > 5500000) throw new Error("Fichier trop volumineux.");
      const imported = JSON.parse(await selected.text());
      const names = await allStates();
      if (imported?.application !== "lorautisme" || ![1, schema].includes(imported.version)) {
        throw new Error("Le fichier ne contient pas de réglages Lor’Autisme valides.");
      }
      const entries = names.map(name => {
        const { initial, validate, upgrade } = definitions.get(name);
        const value = imported.version === 1 && name === "visuals" ? initial : imported.settings?.[name];
        if (!validate(value)) throw new Error("Le fichier ne contient pas de réglages Lor’Autisme valides.");
        return [name, upgrade(value)];
      });
      confirmation("Les réglages actuels de cet appareil seront remplacés.", "Importer", () => {
        let previous;
        try {
          previous = names.map(name => [name, localStorage.getItem(keyPrefix + name)]);
          for (const name of names) localStorage.removeItem(keyPrefix + name);
          for (const [name, value] of entries) localStorage.setItem(keyPrefix + name, JSON.stringify(value));
          toggle.checked = imported.settings.settings.mute;
          file.value = "";
          announce(feedback, "Réglages importés.");
        } catch {
          if (previous) {
            try {
              for (const name of names) localStorage.removeItem(keyPrefix + name);
              for (const [name, raw] of previous) if (raw !== null) localStorage.setItem(keyPrefix + name, raw);
            } catch {
              announce(feedback, "Le navigateur a empêché la restauration des réglages précédents.", true);
              return;
            }
          }
          announce(feedback, "Import impossible. Vérifiez l’espace disponible et les réglages de stockage du navigateur.", true);
        }
      });
    } catch (error) {
      announce(feedback, error instanceof SyntaxError ? "Le fichier JSON est illisible." : error.message, true);
    }
  };
  const save = async () => {
    try {
      const names = await allStates();
      const settings = Object.fromEntries(names.map(name => [name, loadState(name)]));
      download(JSON.stringify({ application: "lorautisme", version: schema, settings }, null, 2),
        "lorautisme-reglages.json", "application/json");
      announce(feedback, "Fichier de réglages exporté.");
    } catch {
      announce(feedback, "Impossible d’exporter les réglages.", true);
    }
  };
  const clear = () => confirmation("Les activités, les routines, les cartes, la frise, le planning et les préférences seront réinitialisées sur cet appareil.", "Effacer les réglages", async () => {
    try {
      const names = await allStates();
      for (const name of names) localStorage.removeItem(keyPrefix + name);
      toggle.checked = false;
      announce(feedback, "Réglages locaux effacés.");
    } catch {
      announce(feedback, "Le navigateur a empêché l’effacement.", true);
    }
  });
  const panel = h("details", { id: "reglages", class: "tool-settings", open: location.hash === "#reglages" },
    h("summary", {}, "Réglages et données locales"),
    h("div", { class: "stack" }, mute, h("p", { class: "muted" },
      "Les réglages sont propres à cet appareil et peuvent être effacés par le navigateur."),
    h("div", { class: "cluster" }, button("Exporter les réglages", save), button("Effacer les réglages", clear, "btn danger")),
    field("Fichier de réglages JSON", file), h("div", {}, button("Importer les réglages", load)), feedback));
  return panel;
}

export function toolFrame(main, id, help) {
  const tool = tools.find(entry => entry.id === id);
  const controls = h("div", { class: "stack tool-work" });
  const mode = button("Plein écran", toggle);
  function update(active) {
    document.body.classList.toggle("focus-mode", active);
    mode.textContent = active ? "Quitter le plein écran" : "Plein écran";
    mode.setAttribute("aria-pressed", String(active));
  }
  async function toggle() {
    if (document.body.classList.contains("focus-mode")) {
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
      update(false);
      return;
    }
    update(true);
    mode.focus();
    try { await main.requestFullscreen?.(); } catch { /* La navigation est déjà masquée. */ }
  }
  document.addEventListener("fullscreenchange", () => update(document.fullscreenElement === main));
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !document.fullscreenElement && document.body.classList.contains("focus-mode")) update(false);
  });
  update(false);
  main.append(h("div", { class: "wrap tool-frame" },
    h("div", { class: "tool-top" }, link("Tous les outils", site("outils.html"), "btn secondary tool-back"), mode),
    h("div", { class: "center stack" }, h("h1", { class: "tool-title" }, tool.title), h("p", { class: "tool-help muted" }, help)),
    controls, julieGlyphs.size > 0 && attribution(["julie"])));
  return controls;
}

export function glyph(value, className = "tool-pic") {
  const item = julieGlyphs.get(value);
  if (item) return pictogramImage(item, { className: "glyph-picture " + className });
  return h("span", { class: className, "aria-hidden": "true" }, julieGlyph(value) ? "❔" : value);
}

export function glyphSelect(name, value) {
  const control = select(name, glyphs.map(value => ({ value, label: value })));
  if (julieGlyphs.size) {
    const keys = new Set([...everydayGlyphs, value]);
    const items = [...keys].filter(key => julieGlyphs.has(key)).map(key => [key, julieGlyphs.get(key)])
      .sort(([, a], [, b]) => a.label.localeCompare(b.label, "fr"));
    control.append(h("optgroup", { label: "Pictogrammes de Julie" },
      items.map(([key, item]) => h("option", { value: key }, item.label + " · " + item.category))));
  }
  if (julieGlyph(value) && !julieGlyphs.has(value)) control.append(h("option", { value }, "Pictogramme enregistré"));
  control.value = value;
  control.name = "icon";
  return control;
}
export const durationInput = (value, required = false) =>
  textInput(value ?? "", { name: "duration", type: "number", inputmode: "numeric", min: 1, max: 86400, required });
export const labelInput = (value, name = "label") => textInput(value, { name, maxlength: 90, required: true });

export function editorForm(onSubmit, fields, actions = [], submit = "Enregistrer") {
  const form = h("form", { class: "stack edit-row", onsubmit: async event => {
    event.preventDefault();
    const control = form.querySelector("[type=submit]");
    control.disabled = true;
    try { await onSubmit(new FormData(form), form); } finally { control.disabled = false; }
  } }, fields, h("div", { class: "cluster" }, h("button", { type: "submit", class: "btn" }, submit), actions));
  return form;
}

export function moveItem(list, index, direction) {
  const next = [...list];
  const destination = index + direction;
  if (destination >= 0 && destination < next.length) {
    [next[destination], next[index]] = [next[index], next[destination]];
  }
  return next;
}

export function rowActions(name, list, index, onMove, onDelete) {
  return [
    button("Monter", () => onMove(-1), "btn secondary", { disabled: index === 0, "aria-label": "Monter " + name }),
    button("Descendre", () => onMove(1), "btn secondary", { disabled: index === list.length - 1, "aria-label": "Descendre " + name }),
    button("Supprimer", () => confirmation("Cet élément sera retiré des réglages de cet appareil.", "Supprimer", onDelete),
      "btn danger", { "aria-label": "Supprimer " + name })
  ];
}

export async function prepareImage(file) {
  if (!file || !file.size) return null;
  if (file.size > 10 * 1024 * 1024 || !/^image\/(png|jpeg|webp)$/.test(file.type)) {
    throw new Error("Choisissez une image PNG, JPEG ou WebP de 10 Mo maximum.");
  }
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 480 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const image = canvas.toDataURL("image/webp", .67);
    if (!validImage(image)) throw new Error("L’image ne peut pas être enregistrée. Essayez une image plus simple.");
    return image;
  } finally {
    bitmap.close();
  }
}

export const imageFileField = name => field("Image personnelle (PNG, JPEG ou WebP)",
  h("input", { name, type: "file", accept: "image/png,image/jpeg,image/webp" }));
