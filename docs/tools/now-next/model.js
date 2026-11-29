import { defineState, shape, validLabel, validGlyph, optionalDuration } from "../../js/toolkit.js";

const validCard = value => shape(value, { label: validLabel, icon: validGlyph });

defineState("now-next", {
  current: { label: "Me préparer", icon: "🎒" },
  next: { label: "Faire une pause", icon: "julie:pause" },
  duration: null
}, value => shape(value, {
  current: validCard, next: item => item === null || validCard(item), duration: optionalDuration
}));
