(function (global) {
  // Rules live in json/filter.json. They are checked top to bottom and the first match wins.
  //
  //   "action": "apps"  -> move the asset to the Apps page
  //   "action": "hide"  -> blacklist it, so it shows up nowhere
  //
  // "match" takes any field from the asset metadata (id, name, author, authorLink,
  // special, featured, url, cover). Every field listed must match.
  //   "text"        -> exact match, ignoring case
  //   "/text/i"     -> pattern (regular expression) test
  //   number, true  -> exact value
  //   [ ... ]       -> any one of its entries may match
  // For list fields such as "special", one matching entry is enough.
  const RULES_URL = 'json/filter.json';
  let rules = [];
  let status = 'filter rules not loaded';
  let loading = null;

  function load() {
    if (!loading) {
      loading = fetch(RULES_URL, { cache: 'no-cache' })
        .then(res => {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.json();
        })
        .then(data => {
          if (!data || !Array.isArray(data.rules)) throw new Error('missing "rules" list');
          rules = data.rules.filter(rule => rule && (rule.action === 'apps' || rule.action === 'hide') && rule.match);
          status = rules.length + (rules.length === 1 ? ' filter rule' : ' filter rules');
        })
        .catch(error => {
          loading = null; // try again on the next load
          status = RULES_URL + ' failed: ' + error.message;
          console.warn(status);
        });
    }
    return loading;
  }

  function matches(value, expected) {
    if (Array.isArray(expected)) return expected.some(item => matches(value, item));
    if (Array.isArray(value)) return value.some(item => matches(item, expected));
    if (value === undefined || value === null) return false;
    if (typeof expected !== 'string') return value === expected;
    const pattern = /^\/(.+)\/([imsu]*)$/.exec(expected);
    if (pattern) {
      try { return new RegExp(pattern[1], pattern[2]).test(String(value)); } catch (e) { return false; }
    }
    return String(value).trim().toLowerCase() === expected.trim().toLowerCase();
  }

  function findRule(asset) {
    const data = Object.assign({}, asset.meta, { name: asset.title, url: asset.file, cover: asset.thumb });
    return rules.find(rule => {
      const entries = Object.entries(rule.match);
      return entries.length > 0 && entries.every(([key, expected]) => matches(data[key], expected));
    }) || null;
  }

  function sortAssets(list) {
    const result = { games: [], apps: [], hidden: [] };
    for (const asset of list) {
      const rule = findRule(asset);
      if (!rule) result.games.push(asset);
      else if (rule.action === 'apps') result.apps.push(asset);
      else result.hidden.push(asset);
    }
    return result;
  }

  global.MovlyModules = global.MovlyModules || {};
  global.MovlyModules.assetFilter = { load, findRule, sortAssets, getStatus: () => status };
})(window);
