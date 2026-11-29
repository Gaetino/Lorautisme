import { data, h, link, site } from "./dom.js";

export const julieAlbum = "https://www.facebook.com/media/set/?vanity&set=a.122233561154567310";
const credits = {
  julie: {
    text: "Pictogrammes : Julie (Studyavecjulie) pour Lor’Autisme",
    link: julieAlbum,
    label: "Album de Julie"
  },
  arasaac: {
    text: "Pictogrammes : Sergio Palao · ARASAAC · Gobierno de Aragón · CC BY-NC-SA 4.0",
    link: "https://creativecommons.org/licenses/by-nc-sa/4.0/",
    label: "CC BY-NC-SA 4.0"
  }
};

const packs = new Map();
const pendingImages = new WeakMap();
const source = item => item?.source === "julie" ? "julie" : "arasaac";
const base = "assets/pictograms/julie/";
const featuredThemes = ["Ciné Relax", "La maison", "Salle de bain", "Les animaux"];
const themeRank = theme => featuredThemes.includes(theme) ? featuredThemes.indexOf(theme) : featuredThemes.length;

export async function pictogramCatalog() {
  const entries = await data("pictogram-catalog");
  const julie = entries.filter(item => item.source === "julie");
  julie.sort((a, b) => themeRank(a.category) - themeRank(b.category));
  return [...julie, ...entries.filter(item => item.source !== "julie")];
}

function loadPack(name) {
  if (!packs.has(name)) {
    const request = fetch(site(base + name + ".json")).then(response => {
      if (!response.ok) throw new Error("Impossible de charger les pictogrammes.");
      return response.json();
    }).catch(error => {
      packs.delete(name);
      throw error;
    });
    packs.set(name, request);
  }
  return packs.get(name);
}

export async function pictogramURL(item, blackAndWhite = false) {
  if (source(item) === "arasaac") return site("assets/pictograms/arasaac/" + item.id + ".png");
  const key = blackAndWhite ? item.blackAndWhite : item.file;
  const contents = await loadPack(item.pack + (blackAndWhite ? "-nb" : ""));
  if (!key || !Object.hasOwn(contents, key)) throw new Error("Pictogramme indisponible.");
  return "data:image/png;base64," + contents[key];
}

export function pictogramImage(item, { className = "visual-picto" } = {}) {
  if (!item) return null;
  const image = h("img", { class: className, alt: "", width: 100, height: 100 });
  if (source(item) === "arasaac") {
    image.src = site("assets/pictograms/arasaac/" + item.id + ".png");
  } else {
    const request = pictogramURL(item).then(url => { image.src = url; });
    pendingImages.set(image, request);
    request.catch(() => { image.hidden = true; });
  }
  return image;
}

export function readyImage(image) {
  return Promise.resolve(pendingImages.get(image)).then(() => image.decode());
}

export function documentSources(groups, pictograms) {
  const known = groups.flatMap(group => group.cards.map(card => pictograms.get(card.picto))).filter(Boolean);
  return [...new Set(known.map(source))];
}

export function creditLines(sources) {
  return sources.map(name => credits[name].text);
}

export function attribution(sources) {
  return h("div", { class: "visual-credits" }, sources.map(name => {
    const credit = credits[name];
    const display = name === "arasaac" ? credit.text.replace(" · " + credit.label, "") : credit.text;
    return h("p", { class: "visual-credit" }, display, " · ", link(credit.label, credit.link));
  }));
}

export function searchPictogram(item, query) {
  const normalize = value => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const details = normalize([item.label, item.category, ...(item.aliases || [])].join(" "));
  return normalize(query.trim()).split(/\s+/).every(word => details.includes(word));
}
