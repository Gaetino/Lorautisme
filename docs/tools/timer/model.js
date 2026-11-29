import { defineState, validId, validGlyph, validLabel, validDuration, validColor, validBoolean, uniqueList, shape } from "../../js/toolkit.js";

export const initialActivities = [
  ["dents", "Se brosser les dents", "julie:dents", 120], ["habits", "S’habiller", "👕", 300],
  ["ranger", "Ranger sa chambre", "julie:la-maison-chambre", 300], ["devoirs", "Faire ses devoirs", "✏️", 900],
  ["douche", "Prendre sa douche", "julie:douche", 600], ["lire", "Lire", "📚", 600],
  ["jouer", "Jouer", "julie:jeux-et-jouets-peluche", 900], ["pause", "Faire une pause", "julie:pause", 300],
  ["partir", "Se préparer pour partir", "🎒", 300], ["dormir", "Aller se coucher", "julie:la-maison-lit", 300]
].map(([id, label, icon, duration]) => ({ id, label, icon, duration, color: "" }));

const validActivity = value => shape(value, {
  id: validId, label: validLabel, icon: validGlyph, duration: validDuration,
  color: color => color === "" || validColor(color)
});

defineState("timer", {
  duration: 300, color: "#3a7d64", showDigits: true, sound: false, hideControls: false,
  message: "Temps écoulé.", activities: initialActivities
}, value => shape(value, {
  duration: validDuration, color: validColor, showDigits: validBoolean, sound: validBoolean,
  hideControls: validBoolean, message: validLabel, activities: a => uniqueList(a, validActivity)
}));
