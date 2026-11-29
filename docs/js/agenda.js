import { h, link, button, field, categoryFilter, select, data, intro, demo, safeURL, download, site, status, announce } from "./dom.js";

const tz = "Europe/Paris";
const frenchDay = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "UTC" });
const frenchTime = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: tz });
const parisDate = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" });
const dayOnly = value => value.length === 10;
const dayDate = value => new Date(value + "T12:00:00Z");
function dateInParis(date) {
  const parts = Object.fromEntries(parisDate.formatToParts(date).map(part => [part.type, part.value]));
  return [parts.year.padStart(4, "0"), parts.month, parts.day].join("-");
}
const eventDay = value => dayOnly(value) ? value : dateInParis(new Date(value));
const endDate = item => item.end || item.start;
export const isPast = item => dayOnly(endDate(item))
  ? eventDay(endDate(item)) < dateInParis(new Date())
  : new Date(endDate(item)).getTime() < Date.now();
export const sortedEvents = items => [...items].sort((a, b) => Date.parse(a.start) - Date.parse(b.start));

function dateLabel(item) {
  const startDay = eventDay(item.start);
  const endDay = eventDay(endDate(item));
  const start = frenchDay.format(dayDate(startDay));
  const startTime = dayOnly(item.start) ? "" : " à " + frenchTime.format(new Date(item.start));
  if (!item.end) return start + startTime;
  if (startDay === endDay) return start + startTime + (dayOnly(item.end) ? "" : " – " + frenchTime.format(new Date(item.end)));
  return start + startTime + " au " + frenchDay.format(dayDate(endDay)) +
    (dayOnly(item.end) ? "" : " à " + frenchTime.format(new Date(item.end)));
}

const icsEscape = value => String(value).replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/[,;]/g, "\\$&");
const icsInstant = value => new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
const icsDay = (value, offset = 0) => {
  const date = dayDate(value);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10).replaceAll("-", "");
};
function foldICal(line) {
  const encoder = new TextEncoder();
  let result = "";
  let column = 0;
  for (const char of line) {
    const length = encoder.encode(char).length;
    if (column + length > 75) { result += "\r\n "; column = 1; }
    result += char;
    column += length;
  }
  return result;
}
function calendarFile(item) {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//LorAutisme//Agenda FR//FR", "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT", "UID:" + icsEscape(item.id) + "@lorautisme.fr",
    "DTSTAMP:" + icsInstant(Date.now()), "SUMMARY:" + icsEscape(item.title),
    "DESCRIPTION:" + icsEscape([item.description, item.practical, item.demo && "Événement de démonstration"].filter(Boolean).join("\n")),
    "LOCATION:" + icsEscape(item.location || "")];
  if (dayOnly(item.start)) {
    lines.push("DTSTART;VALUE=DATE:" + icsDay(item.start), "DTEND;VALUE=DATE:" + icsDay(endDate(item), 1));
  } else {
    lines.push("DTSTART:" + icsInstant(item.start));
    if (item.end) lines.push("DTEND:" + icsInstant(item.end));
  }
  lines.push("END:VEVENT", "END:VCALENDAR");
  download(lines.map(foldICal).join("\r\n") + "\r\n", item.id + ".ics", "text/calendar;charset=utf-8");
}

export function eventCard(item, compact = false) {
  const date = dayDate(eventDay(item.start));
  const image = safeURL(item.image, { local: true });
  const registration = safeURL(item.url);
  const dateBlock = h("span", { class: "date-block", "aria-hidden": "true" },
    h("b", {}, date.getUTCDate()),
    new Intl.DateTimeFormat("fr-FR", { month: "short", timeZone: "UTC" }).format(date));
  const title = compact ? link(item.title, site("agenda.html?event=" + encodeURIComponent(item.id))) : item.title;
  return h("article", { class: "card", id: compact ? null : "event-" + item.id },
    h("div", { class: "event-heading" }, dateBlock, h("div", { class: "stack", style: "gap:.25rem" },
      h("div", { class: "cluster" }, h("span", { class: "tag" }, item.category), demo(item),
        !compact && h("span", { class: "meta" }, isPast(item) ? "Passé" : "À venir")),
      h("h3", {}, title))),
    h("p", { class: "meta" }, h("time", { datetime: item.start }, dateLabel(item))),
    item.location && h("p", { class: "muted" }, item.location),
    !compact && [h("p", {}, item.description),
      item.practical && h("p", { class: "muted" }, item.practical),
      h("div", { class: "actions cluster" },
        button("Télécharger le fichier ICS", () => calendarFile(item), "btn secondary", { "aria-label": "Télécharger le fichier ICS — " + item.title }),
        registration && !isPast(item) && link("Informations et réservation", registration, "btn"),
        image && link("Voir l’affiche", image, "btn secondary", { "aria-label": "Voir l’affiche — " + item.title }))]);
}

const monthLabel = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
const weekdayNames = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
const isoDay = date => date.toISOString().slice(0, 10);

export async function agendaPage(main) {
  main.append(intro("Agenda", "Retrouvez les rencontres, les ateliers et les sorties de Lor’Autisme."));
  const items = sortedEvents(await data("events"));
  const requested = new URL(location.href).searchParams.get("event");
  const featured = items.find(item => item.id === requested);
  const category = categoryFilter(items);
  const period = select("Période", [
    { value: "upcoming", label: "À venir" }, { value: "past", label: "Passés" }, { value: "all", label: "Tous les événements" }
  ], featured && isPast(featured) ? "past" : "upcoming");
  const display = h("div", { class: "stack" });
  const results = status();
  let mode = "list";
  let chosenDay = "";
  const start = featured || items.find(item => !isPast(item));
  const first = dayDate(start ? eventDay(start.start) : dateInParis(new Date()));
  const month = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), 1, 12));

  const listButton = button("Liste", () => changeMode("list"));
  const monthButton = button("Calendrier", () => changeMode("month"));
  function changeMode(nextMode) {
    mode = nextMode;
    render();
  }
  function eventList(filtered) {
    return filtered.length
      ? h("div", { class: "grid grid-2" }, filtered.map(item => eventCard(item)))
      : h("p", { class: "notice" }, "Aucun événement pour cette sélection.");
  }
  function calendar(filtered) {
    const label = monthLabel.format(month);
    const year = month.getUTCFullYear();
    const index = month.getUTCMonth();
    const offset = (month.getUTCDay() + 6) % 7;
    const last = new Date(Date.UTC(year, index + 1, 0, 12)).getUTCDate();
    const entries = new Map();
    for (let number = 1; number <= last; number++) {
      const date = isoDay(new Date(Date.UTC(year, index, number, 12)));
      const matches = filtered.filter(item => eventDay(item.start) <= date && eventDay(endDate(item)) >= date);
      if (matches.length) entries.set(date, matches);
    }
    if (!entries.has(chosenDay)) chosenDay = entries.keys().next().value || "";
    const details = h("div", { class: "stack" });
    const dayButtons = [];
    function renderDay() {
      for (const [date, control] of dayButtons) control.setAttribute("aria-pressed", String(date === chosenDay));
      details.replaceChildren(
        chosenDay && h("h3", {}, frenchDay.format(dayDate(chosenDay))) || h("h3", {}, "Événements du mois"),
        eventList(entries.get(chosenDay) || []));
    }
    const cells = weekdayNames.map(name => h("div", { class: "weekday" }, h("abbr", { title: name }, name.slice(0, 3))));
    for (let i = 0; i < Math.ceil((offset + last) / 7) * 7; i++) {
      const number = i - offset + 1;
      if (number < 1 || number > last) {
        cells.push(h("div", { "aria-hidden": "true" }));
        continue;
      }
      const date = isoDay(new Date(Date.UTC(year, index, number, 12)));
      const matches = entries.get(date);
      if (!matches) {
        cells.push(h("div", {}, number));
        continue;
      }
      const control = button(String(number), () => { chosenDay = date; renderDay(); }, "", {
        "aria-label": frenchDay.format(dayDate(date)) + " · " + matches.length + (matches.length > 1 ? " événements" : " événement")
      });
      dayButtons.push([date, control]);
      cells.push(h("div", {}, control));
    }
    renderDay();
    function shift(delta, id) {
      month.setUTCMonth(month.getUTCMonth() + delta);
      chosenDay = "";
      render();
      document.getElementById(id)?.focus();
    }
    return h("div", { class: "stack" },
      h("div", { class: "cluster" },
        button("Mois précédent", () => shift(-1, "prev-month"), "btn secondary", { id: "prev-month" }),
        h("h3", { "aria-live": "polite" }, label),
        button("Mois suivant", () => shift(1, "next-month"), "btn secondary", { id: "next-month" })),
      h("div", { class: "calendar", "aria-label": "Calendrier de " + label }, cells), details);
  }
  function render() {
    const filtered = items.filter(item => (!category.value || item.category === category.value) &&
      (period.value === "all" || isPast(item) === (period.value === "past")));
    const ordered = period.value === "past" ? [...filtered].reverse() : filtered;
    listButton.setAttribute("aria-pressed", String(mode === "list"));
    monthButton.setAttribute("aria-pressed", String(mode === "month"));
    announce(results, filtered.length + (filtered.length === 1 ? " événement correspond aux filtres." : " événements correspondent aux filtres."));
    display.replaceChildren(mode === "month" ? calendar(filtered) : eventList(ordered));
  }
  category.addEventListener("change", render);
  period.addEventListener("change", render);
  main.append(h("section", { class: "section wrap stack", "aria-label": "Consulter les événements" },
    h("div", { class: "filter-bar" }, field("Catégorie", category), field("Période", period),
      h("div", { class: "cluster", role: "group", "aria-label": "Mode d’affichage" }, listButton, monthButton)),
    results, display));
  render();
  if (featured) document.getElementById("event-" + featured.id)?.scrollIntoView({ block: "center" });
}
