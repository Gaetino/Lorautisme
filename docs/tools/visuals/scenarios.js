import { h, link, button, data, site, status, confirmation, announce } from "../../js/dom.js";
import { toolFrame, makeId, loadState, saveState } from "../../js/toolkit.js";
import { visualDocument, outputControls } from "./document.js";
import { pictogramCatalog } from "../../js/pictograms.js";
import "./model.js";

const examples = [
  { title: "Aller chez le médecin", help: "Les étapes du rendez-vous peuvent varier. Un adulte peut te dire ce qui est prévu.",
    steps: [
      ["medecin", "Je vais au rendez-vous avec un adulte."],
      ["attendre", "Je peux attendre avant d’entrer."],
      ["bonjour", "Quand c’est mon tour, j’entre. Je peux dire bonjour."],
      ["parler", "Je peux dire ce que je ressens ou le montrer."],
      ["examen", "Le médecin peut m’examiner et m’expliquer ce qu’il fait."],
      ["aide", "Je peux poser une question ou demander une pause."],
      ["au-revoir", "Quand le rendez-vous est terminé, je repars."]
    ] },
  { title: "Sortie scolaire", help: "Cet exemple est une sortie en bus avec un pique-nique. Vérifie le programme avec ton école.",
    steps: [
      ["sac", "Je prépare mon sac pour la sortie."], ["ecole", "Je retrouve ma classe à l’école."],
      ["bus", "Je monte dans le bus avec mon groupe."], ["sortie", "Je découvre le lieu avec mon groupe."],
      ["pique-nique", "Je mange mon pique-nique si c’est prévu."],
      ["aide", "Je peux demander de l’aide ou une pause à un adulte."], ["ecole", "Je reviens à l’école avec mon groupe."]
    ] },
  { title: "Aller au Ciné Relax", help: "Les pictogrammes peuvent t’aider à demander une pause ou à montrer ce que tu ressens.",
    steps: [
      ["cinema", "J’arrive au cinéma."], ["tickets", "Je présente mon ticket."],
      ["salle-cinema", "J’entre dans la salle."], ["sieges", "Je choisis une place ou je rejoins la mienne."],
      ["lumiere-eteinte", "La lumière baisse quand le film commence."],
      ["casque-anti-bruit", "Je peux mettre mon casque si j’en ai besoin."],
      ["pause", "Je peux demander une pause."]
    ] },
  { title: "Prendre le bus", help: "Un adulte peut t’aider à repérer ton arrêt si tu en as besoin.",
    steps: [
      ["attendre", "J’attends le bus à l’arrêt."], ["bus", "Quand le bus arrive, je le laisse s’arrêter, puis je monte."],
      ["pause", "Pendant le trajet, je peux rester assis si une place est libre."],
      ["aide", "Je peux demander de l’aide pour reconnaître mon arrêt."], ["au-revoir", "À mon arrêt, je descends."]
    ] }
];

export async function renderScenarios(main) {
  const [entries, julie] = await Promise.all([pictogramCatalog(), data("scenarios-julie")]);
  const pictograms = new Map(entries.map(item => [item.key, item]));
  const scenarios = [...examples, ...julie];
  const frame = toolFrame(main, "scenarios", "Choisis une situation à découvrir étape par étape.");
  const preview = h("div", { class: "visual-print-area stack" });
  const help = h("p", { class: "muted screen-only" });
  const feedback = status();
  const frise = site("tools/frise/index.html");
  let selected = 0;
  function documentData() {
    const scenario = scenarios[selected];
    return { title: scenario.title, groups: [{ label: "", cards: scenario.steps.map(([picto, label], index) =>
      ({ id: "exemple-" + index, picto, label })) }] };
  }

  const output = outputControls(preview, documentData, pictograms);
  const choices = scenarios.map((scenario, index) => button(scenario.title, () => {
    selected = index;
    draw();
  }));

  function draw() {
    const { title, groups } = documentData();
    help.textContent = scenarios[selected].help;
    preview.replaceChildren(visualDocument(title, groups, pictograms));
    choices.forEach((choice, index) => choice.setAttribute("aria-pressed", String(index === selected)));
    output.refresh();
  }

  function adapt() {
    const { title, groups } = documentData();
    const copy = () => {
      const state = loadState("visuals");
      const strip = { title, cards: groups[0].cards.map(card => ({ ...card, id: makeId() })) };
      if (saveState("visuals", { ...state, strip }, feedback)) location.assign(frise);
    };
    if (loadState("visuals").strip.cards.length) {
      confirmation("La frise en cours sera remplacée par une copie modifiable de ce scénario.", "Remplacer ma frise", copy);
    } else copy();
  }

  frame.append(h("div", { class: "cluster screen-only", role: "group", "aria-label": "Choisir un scénario" }, choices),
    help, preview, output.controls,
    h("div", { class: "cluster screen-only" }, button("Adapter dans ma frise", adapt),
      link("Ouvrir ma frise", frise, "btn quiet")), feedback);
  draw();
}
