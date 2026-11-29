import { defineState, shape, uniqueList, validId, validLabel, validGlyph } from "../../js/toolkit.js";
const defaults = [
  ["🙂", "Je suis content."], ["😢", "Je suis triste."], ["😠", "Je suis en colère."],
  ["😟", "J’ai peur."], ["😴", "Je suis fatigué."], ["🔊", "Il y a trop de bruit."],
  ["🤝", "J’ai besoin d’aide."], ["⏸️", "J’ai besoin d’une pause."],
  ["🤫", "J’ai besoin d’être seul."], ["❔", "Je ne sais pas comment je me sens."]
].map(([icon, label], i) => ({ id: "carte-" + (i + 1), icon, label }));

const validCard = value => shape(value, { id: validId, label: validLabel, icon: validGlyph });
defineState("emotions", { cards: defaults }, value => shape(value, {
  cards: cards => uniqueList(cards, validCard)
}));
