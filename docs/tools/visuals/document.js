import { h, link, button, site, download, status, announce } from "../../js/dom.js";

export const credit = "Pictogrammes : Sergio Palao · ARASAAC · Gobierno de Aragón · CC BY-NC-SA 4.0";
const license = "https://creativecommons.org/licenses/by-nc-sa/4.0/";
const origin = "https://arasaac.org/";

export const pictoSource = item => site("assets/pictograms/arasaac/" + item.id + ".png");

export function pictoImage(item) {
  return item && h("img", { class: "visual-picto", src: pictoSource(item), alt: "", width: 100, height: 100 });
}

export function attribution() {
  return h("p", { class: "visual-credit" }, "Pictogrammes : Sergio Palao · ", link("ARASAAC", origin),
    " · Gobierno de Aragón · ", link("CC BY-NC-SA 4.0", license));
}

export function visualDocument(title, groups, pictograms, controls) {
  return h("section", { class: "tool-card visual-document stack", "aria-label": "Support visuel" },
    h("h2", {}, title),
    groups.map(group => h("section", { class: "visual-group stack", "aria-label": group.label || "Séquence" },
      group.label && h("h3", {}, group.label),
      group.cards.length ? h("ol", { class: "visual-cards", role: "list" }, group.cards.map((card, index) =>
        h("li", { class: "visual-card", "data-card-id": card.id },
          h("div", { class: "visual-card-body" },
            h("span", { class: "visual-order", "aria-hidden": "true" }, index + 1),
            pictoImage(pictograms.get(card.picto)),
            card.time && h("time", { datetime: card.time, class: "visual-time" }, card.time.replace(":", " h ")),
            h("p", {}, card.label)),
          controls?.(card, group.cards, index)))) : h("p", { class: "muted screen-only" }, "Aucun pictogramme."))),
    attribution());
}

function wrapLines(context, text, width) {
  const lines = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? line + " " + word : word;
    if (context.measureText(next).width <= width) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    for (const char of word) {
      if (context.measureText(line + char).width > width) {
        lines.push(line);
        line = "";
      }
      line += char;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function loadPicture(url) {
  const image = new Image();
  image.src = url;
  return image.decode().then(() => image);
}

async function exportPNG(title, groups, pictograms) {
  const width = 1440;
  const margin = 54;
  const columns = 5;
  const gap = 16;
  const cardWidth = (width - margin * 2 - gap * (columns - 1)) / columns;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  const context = canvas.getContext("2d");
  context.font = "bold 56px system-ui";
  const titleLines = wrapLines(context, title, width - margin * 2);
  context.font = "600 24px system-ui";
  let y = margin + titleLines.length * 66;
  const layout = [];
  for (const group of groups) {
    if (!group.cards.length) continue;
    const labelY = y + 24;
    if (group.label) y += 50;
    y += 18;
    const cards = group.cards.map((card, index) => ({
      ...card, index, lines: wrapLines(context, card.label, cardWidth - 30)
    }));
    for (let index = 0; index < cards.length; index += columns) {
      const row = cards.slice(index, index + columns);
      const height = 182 + Math.max(...row.map(card => card.lines.length * 30 + (card.time ? 30 : 0)));
      row.forEach((card, column) => Object.assign(card, { x: margin + column * (cardWidth + gap), y, height }));
      y += height + gap;
    }
    layout.push({ label: group.label, labelY, cards });
    y += 14;
  }
  canvas.height = y + margin + 24;
  const imageKeys = new Set(layout.flatMap(group => group.cards.map(card => card.picto)));
  const images = new Map(await Promise.all([...imageKeys].map(async key => {
    const item = pictograms.get(key);
    return [key, item ? await loadPicture(pictoSource(item)) : null];
  })));
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#192e27";
  context.font = "bold 56px system-ui";
  titleLines.forEach((line, index) => context.fillText(line, margin, margin + 52 + index * 66));
  for (const group of layout) {
    if (group.label) {
      context.fillStyle = "#255644";
      context.font = "bold 30px system-ui";
      context.fillText(group.label, margin, group.labelY);
    }
    for (const card of group.cards) {
      const { x, y, height } = card;
      context.fillStyle = "#f8faf7";
      context.fillRect(x, y, cardWidth, height);
      context.strokeStyle = "#b9c9bc";
      context.strokeRect(x + .5, y + .5, cardWidth - 1, height - 1);
      context.fillStyle = "#255644";
      context.font = "bold 22px system-ui";
      context.fillText(card.index + 1, x + 12, y + 29);
      const image = images.get(card.picto);
      if (image) {
        const scale = 126 / Math.max(image.naturalWidth, image.naturalHeight);
        const imageWidth = image.naturalWidth * scale;
        const imageHeight = image.naturalHeight * scale;
        context.drawImage(image, x + (cardWidth - imageWidth) / 2, y + 25 + (126 - imageHeight) / 2, imageWidth, imageHeight);
      }
      if (card.time) context.fillText(card.time.replace(":", " h "), x + 15, y + 172);
      context.fillStyle = "#192e27";
      context.font = "600 24px system-ui";
      card.lines.forEach((line, index) => context.fillText(line, x + 15, y + 173 + (card.time ? 30 : 0) + index * 30));
    }
  }
  context.fillStyle = "#4c6057";
  context.font = "22px system-ui";
  context.fillText(credit, margin, y + 20);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Impossible de générer l’image.");
  const name = title.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80).replace(/-$/, "");
  download(blob, (name || "support-visuel") + ".png", "image/png");
}

export function outputControls(preview, getDocument, pictograms) {
  const feedback = status();
  const print = button("Imprimer / Enregistrer en PDF", async () => {
    print.disabled = true;
    try {
      announce(feedback, "");
      await Promise.all([...preview.querySelectorAll("img")].map(image => image.decode()));
      window.print();
    } catch {
      announce(feedback, "Les pictogrammes n’ont pas pu être chargés. Réessaie avant d’imprimer.", true);
    } finally {
      print.disabled = false;
    }
  }, "btn");
  const png = button("Télécharger le PNG", async () => {
    const { title, groups } = getDocument();
    png.disabled = true;
    try {
      await exportPNG(title, groups, pictograms);
      announce(feedback, "Image PNG téléchargée.");
    } catch {
      announce(feedback, "Le téléchargement de l’image a échoué. Réessaie.", true);
    } finally {
      png.disabled = false;
    }
  });
  const controls = h("div", { class: "stack screen-only" }, h("div", { class: "cluster" }, print, png), feedback);
  return { controls, refresh: () => {
    const empty = !getDocument().groups.some(group => group.cards.length);
    controls.hidden = empty;
    announce(feedback, "");
  } };
}
