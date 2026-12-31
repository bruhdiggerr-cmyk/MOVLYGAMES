(function (global) {
  const GN = {
    json: [
      "https://cdn.jsdelivr.net/gh/RoccosTacis/assets@main/zones.json",
      "https://raw.githubusercontent.com/RoccosTacis/assets/main/zones.json",
      "https://rawcdn.githack.com/RoccosTacis/assets/main/zones.json"
    ],
    html: "https://rawcdn.githack.com/Rocky11234321/html/main",
    cover: "https://raw.githubusercontent.com/Rocky11234321/covers/main"
  };
  const GN_BLOCKED = /https?:\/\/cdn\.jsdelivr\.net\/gh\/(gn-math|tty67hlt6jf6|genizy)\/([^\/@"'\s]+)(?:@([^\/"'\s]+))?\//g;

  async function loadGn() {
    let data = null;
    for (const url of GN.json) {
      try {
        const res = await fetch(url);
        if (res.ok) { data = await res.json(); break; }
      } catch (e) {}
    }
    if (!data) return [];
    const rows = Array.isArray(data)
      ? data
      : (data && typeof data === 'object'
        ? [data.zones, data.games, data.items, ...Object.values(data)].find(Array.isArray) || []
        : []);
    const fill = x => String(x || "").replace("{HTML_URL}", GN.html).replace("{COVER_URL}", GN.cover);
    return rows.map(z => {
      if (!z || typeof z !== 'object') return null;
      const title = String(z.name || z.title || "").trim();
      const url = fill(z.url || z.link);
      const img = fill(z.cover || z.image || z.thumb);
      if (!title || title.startsWith("[!]") || !/^https?:\/\//i.test(url) || /discord\.(gg|com)|mailto:/i.test(url)) return null;
      return { title, file: url, lib: "gn", thumb: /^https?:\/\//i.test(img) ? img : "", meta: z };
    }).filter(Boolean);
  }

  function gnCandidates(url) {
    const pages = /\.(html?|php)([?#]|$)/i.test(url)
      ? [url]
      : url.endsWith("/") ? [url + "index.html"] : [url + "/index.html", url + ".html", url];
    const raw = u => {
      const m = /^https:\/\/cdn\.jsdelivr\.net\/gh\/([^/]+)\/([^/@]+)@([^/]+)\/(.*)$/.exec(u);
      return m ? "https://raw.githubusercontent.com/" + m[1] + "/" + m[2] + "/" + m[3] + "/" + m[4] : null;
    };
    const jsdelivr = u => {
      const m = /^https:\/\/rawcdn\.githack\.com\/([^/]+)\/([^/]+)\/([^/]+)\/(.*)$/.exec(u);
      return m ? "https://cdn.jsdelivr.net/gh/" + m[1] + "/" + m[2] + "@" + m[3] + "/" + m[4] : null;
    };
    return pages.flatMap(u => [u, jsdelivr(u), raw(u)]).filter(Boolean);
  }

  function gnClean(html) {
    return html.replace(GN_BLOCKED, (m, user, repo, ref) =>
      "https://rawcdn.githack.com/" + user + "/" + repo + "/" + (ref && ref !== "latest" ? ref : "main") + "/");
  }

  global.MovlyModules = global.MovlyModules || {};
  global.MovlyModules.gameCatalog = { loadGn, gnCandidates, gnClean };
})(window);
