import { defineState, shape, uniqueList, validId, validLabel, validGlyph, validImage, optionalDuration, validBoolean } from "../../js/toolkit.js";

const step = ([label, icon, duration], index) => ({ id: "etape-" + index, label, icon, duration: duration || null, image: "" });
const routine = (id, label, steps) => ({ id, label, steps: steps.map(step) });

const initialRoutines = [
  routine("matin", "Routine du matin", [
    ["Me lever", "☀️"], ["Prendre mon petit-déjeuner", "🥣", 900], ["Me brosser les dents", "julie:dents", 120],
    ["M’habiller", "👕", 600], ["Préparer mon cartable", "🎒", 300], ["Partir à l’école", "🏫"]
  ]),
  routine("soir", "Routine du soir", [
    ["Mettre mon pyjama", "👕", 300], ["Me brosser les dents", "julie:dents", 120], ["Lire une histoire", "📚", 600], ["Me coucher", "julie:la-maison-lit"]
  ]),
  routine("ecole", "Préparation pour l’école", [
    ["Vérifier mon cartable", "🎒", 300], ["Prendre mon goûter", "🍎", 120], ["Mettre mes chaussures", "👟", 180], ["Partir à l’école", "🏫"]
  ]),
  routine("retour", "Retour de l’école", [
    ["Poser mon cartable", "🎒"], ["Goûter", "🍎", 900], ["Faire une pause", "julie:pause", 300]
  ])
];

const validStep = value => shape(value, {
  id: validId, label: validLabel, icon: validGlyph, image: validImage, duration: optionalDuration
});
const validRoutine = value => shape(value, {
  id: validId, label: validLabel, steps: steps => uniqueList(steps, validStep, 24)
});

const legacyTimed = new Set(["matin:etape-2", "soir:etape-1", "retour:etape-2"]);
function upgrade(settings) {
  if (settings.timersVersion === 1) return { ...settings, timerSound: settings.timerSound ?? true };
  const routines = settings.routines.map(routine => {
    const template = initialRoutines.find(item => item.id === routine.id);
    if (!template) return routine;
    return { ...routine, steps: routine.steps.map(step => {
      const original = template.steps.find(item => item.id === step.id && item.label === step.label && item.icon === step.icon);
      if (!original?.duration || step.duration !== null || legacyTimed.has(routine.id + ":" + step.id)) return step;
      return { ...step, duration: original.duration };
    }) };
  });
  return { ...settings, routines, timerSound: settings.timerSound ?? true, timersVersion: 1 };
}

defineState("routines", { routines: initialRoutines, timerSound: true, timersVersion: 1 }, value => shape(value, {
  routines: entries => uniqueList(entries, validRoutine, 25),
  timerSound: value => value === undefined || validBoolean(value),
  timersVersion: value => value === undefined || value === 1
}), upgrade);
