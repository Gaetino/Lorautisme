import { defineState, shape, uniqueList, validId, validLabel } from "../../js/toolkit.js";

export const periods = [
  { value: "morning", label: "Matin" }, { value: "midday", label: "Midi" },
  { value: "afternoon", label: "Après-midi" }, { value: "evening", label: "Soir" }
];

const validPeriod = value => periods.some(period => period.value === value);
const validTime = value => typeof value === "string" && (!value || /^([01]\d|2[0-3]):[0-5]\d$/.test(value));

export const maximumCards = 36;

const common = { id: validId, picto: validId, label: validLabel };
const stripCard = entry => shape(entry, common);
const scheduleCard = entry => shape(entry, { ...common, period: validPeriod, time: validTime });
const board = (value, validate) => shape(value, {
  title: validLabel, cards: cards => uniqueList(cards, validate, maximumCards)
});

defineState("visuals", {
  strip: { title: "Ma frise", cards: [] },
  day: { title: "Ma journée", cards: [] }
}, value => shape(value, {
  strip: value => board(value, stripCard), day: value => board(value, scheduleCard)
}));
