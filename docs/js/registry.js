export const tools = [
  { id: "timer", title: "Timer visuel", description: "Vois combien de temps il reste.", icon: "⏱️", tone: "tone-cream" },
  { id: "routines", title: "Mes routines", description: "Avance une étape à la fois.", icon: "📋", tone: "tone-green" },
  { id: "now-next", title: "Maintenant / Après", description: "Découvre ce que tu feras ensuite.", icon: "🔄", tone: "tone-blue" },
  { id: "emotions", title: "Comment je me sens ?", description: "Montre une émotion ou un besoin.", icon: "💬", tone: "tone-rose" },
  { id: "frise", title: "Créer sa frise de pictogrammes", description: "Compose et imprime une suite de pictogrammes.", icon: "🖼️", tone: "tone-apricot" },
  { id: "planning", title: "Mon planning visuel", description: "Place les activités aux bons moments de ta journée.", icon: "🗓️", tone: "tone-aqua" },
  { id: "scenarios", title: "Scénarios sociaux", description: "Découvre les étapes d’un rendez-vous ou d’une sortie.", icon: "📖", tone: "tone-lavender" }
];
export const toolPath = id => "tools/" + id + "/index.html";
