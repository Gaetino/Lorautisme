const scope = self.registration.scope;
const prefix = "lorautisme-" + scope;
const cacheName = prefix + "v5";
const paths = [
  "./", "index.html", "association.html", "actualites.html", "article.html", "agenda.html", "ressources.html",
  "contact.html", "pictogrammes.html", "presse.html", "outils.html", "admin.html", "confidentialite.html", "mentions.html", "manifest.webmanifest",
  "css/main.css", "css/components.css", "css/tools.css", "css/visuals.css", "js/main.js", "js/dom.js", "js/pages.js",
  "js/registry.js", "js/pictograms.js", "js/download-pictograms.js", "js/press.js", "js/news.js", "js/agenda.js", "js/resources.js", "js/admin.js", "js/toolkit.js", "js/countdown.js",
  "tools/timer/index.html", "tools/timer/app.js", "tools/timer/model.js",
  "tools/routines/index.html", "tools/routines/app.js", "tools/routines/model.js",
  "tools/routines/reglages.html", "tools/routines/settings.js",
  "tools/frise/index.html", "tools/planning/index.html", "tools/scenarios/index.html",
  "tools/visuals/model.js", "tools/visuals/document.js", "tools/visuals/builder.js", "tools/visuals/scenarios.js",
  "data/pictograms.json", "data/pictogram-catalog.json", "data/scenarios-julie.json", "data/press.json",
  "assets/pictograms/arasaac/CREDITS.txt", "assets/pictograms/julie/CREDITS.txt",
  "tools/now-next/index.html", "tools/now-next/app.js", "tools/now-next/model.js",
  "tools/emotions/index.html", "tools/emotions/app.js", "tools/emotions/model.js",
  "data/config.json", "data/events.json", "data/news.json", "data/resources.json",
  "assets/icons/chevron.svg", "assets/icons/icon-192.png", "assets/icons/icon-512.png",
  "assets/images/logo.webp", "assets/images/atelier-creatif.webp",
  "assets/images/apero-echange.webp", "assets/documents/ma-fiche-routine.pdf",
  "assets/documents/preparer-une-routine.pdf", "assets/documents/reperes-college.pdf"
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    const fresh = path => new Request(new URL(path, scope), { cache: "reload" });
    await cache.addAll(paths.map(fresh));
    const catalog = await (await cache.match(fresh("data/pictogram-catalog.json"))).json();
    const images = new Set(catalog.flatMap(item => {
      if (item.source !== "julie") return ["assets/pictograms/arasaac/" + item.id + ".png"];
      const pack = "assets/pictograms/julie/" + item.pack;
      return item.blackAndWhite ? [pack + ".json", pack + "-nb.json"] : [pack + ".json"];
    }));
    await cache.addAll([...images].map(fresh));
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const { request } = event;
  if (request.method !== "GET" || !request.url.startsWith(scope) || request.headers.has("range")) return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const dataFile = url.pathname.startsWith(new URL("data/", scope).pathname);
  const navigation = request.mode === "navigate";
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const cached = () => cache.match(request, { ignoreSearch: navigation });
    if (!dataFile && !navigation) {
      const stored = await cached();
      if (stored) return stored;
    }
    try {
      const response = await fetch(request);
      if (response.ok && !response.redirected) {
        try { await cache.put(navigation ? url.origin + url.pathname : request, response.clone()); }
        catch { /* La réponse reste utilisable lorsque le stockage est saturé. */ }
      }
      return response;
    } catch {
      const stored = await cached();
      return stored || new Response("Ce contenu n’est pas disponible hors connexion.", {
        status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" }
      });
    }
  })());
});
