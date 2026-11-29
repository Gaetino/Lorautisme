export const root = new URL("../", import.meta.url);
export const site = (path = "") => new URL(path, root).href;

export function h(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) {
    if (value === false || value == null) continue;
    if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? "" : value);
  }
  node.append(...children.flat(Infinity).filter(child => child != null && child !== false));
  return node;
}

export function safeURL(value, { local = false } = {}) {
  if (typeof value !== "string" || !value.trim() || /[\\\u0000-\u001f]/u.test(value)) return null;
  try {
    const url = new URL(value.trim(), root);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
    if (local && (url.origin !== root.origin || !url.pathname.startsWith(root.pathname))) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function link(label, href, className, attrs = {}) {
  return h("a", { href, class: className, ...attrs }, label);
}

export function button(label, action, className = "btn secondary", attrs = {}) {
  return h("button", { type: "button", class: className, onclick: action, ...attrs }, label);
}

export const icon = text => h("span", { class: "icon", "aria-hidden": "true" }, text);
export const demo = item => item.demo && h("span", { class: "tag demo" }, "Démonstration");

export function field(label, control) {
  return h("label", { class: "field" }, h("span", {}, label), control);
}

export function select(label, options, value) {
  const element = h("select", { "aria-label": label },
    options.map(option => h("option", { value: option.value }, option.label)));
  if (value != null) element.value = value;
  return element;
}

export function categoryFilter(items) {
  const names = [...new Set(items.map(item => item.category))].sort((a, b) => a.localeCompare(b, "fr"));
  return select("Catégorie", [{ value: "", label: "Toutes les catégories" },
    ...names.map(name => ({ value: name, label: name }))]);
}

export function intro(title, description) {
  return h("section", { class: "page-intro" }, h("div", { class: "wrap stack" },
    h("h1", {}, title), description && h("p", {}, description)));
}

export function card(title, description, pictogram, tone) {
  return h("article", { class: tone ? "card card-toned " + tone : "card" }, pictogram && icon(pictogram),
    h("h3", {}, title), h("p", { class: "muted" }, description));
}

export function section(title, children, { id, tone, description, action } = {}) {
  return h("section", { id, class: tone ? "section section-tint " + tone : "section" },
    h("div", { class: "wrap" }, h("div", { class: "section-head" },
      h("div", {}, h("h2", {}, title), description && h("p", { class: "muted" }, description)), action),
    children));
}

const requests = new Map();
export function data(name) {
  if (!requests.has(name)) {
    requests.set(name, fetch(site("data/" + name + ".json")).then(response => {
      if (!response.ok) throw new Error("Impossible de charger " + name);
      return response.json();
    }));
  }
  return requests.get(name);
}

export function download(content, name, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = h("a", { href: url, download: name });
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

export function fileInput(accept) {
  return h("input", { type: "file", accept });
}

export function announce(element, message, error = false) {
  element.textContent = message;
  element.classList.toggle("error", error);
}

export const status = () => h("p", { role: "status", class: "status" });
export const textInput = (value = "", attrs = {}) => h("input", { value, ...attrs });
export const check = (title, checked = false, name) =>
  h("label", { class: "check" }, h("input", { type: "checkbox", checked, name }), title);

export function confirmation(message, actionLabel, action) {
  const description = h("p", {}, message);
  const heading = h("h2", { id: "confirm-title" }, actionLabel + " ?");
  const dialog = h("dialog", { class: "dialog", "aria-labelledby": "confirm-title" },
    h("div", { class: "stack" }, heading, description, h("div", { class: "cluster" },
      button("Annuler", () => dialog.close(), "btn secondary", { autofocus: true }),
      button(actionLabel, () => { dialog.close(); action(); }, "btn danger"))));
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
}
