/* prompts: read from your Google Sheet, published to the web as CSV.
   One sheet, two columns: "reflect" (prompts for writing on the tag) and "do something" (prompts for the slip).
   Add rows any time; the tool reads the sheet again each day.
   Only this sheet is read from the web. Recordings stay on this computer. */
const PROMPTS = (() => {
  const KEY = 'cb_prompts', USED = 'cb_prompts_used_';
  const store = {
    get(k, d){ try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  // CSV with quoted cells, commas and line breaks inside quotes
  function parseCSV(text){
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) {
        if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') q = false;
        else cell += ch;
      } else if (ch === '"') q = true;
      else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += ch;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }

  // find the two columns by their header, whatever their order
  function columns(rows){
    const head = (rows[0] || []).map(h => h.trim().toLowerCase());
    const ri = head.findIndex(h => /reflect|write/.test(h)), di = head.findIndex(h => /^do|do something/.test(h));
    const col = i => i < 0 ? [] : rows.slice(1).map(r => (r[i] || '').trim()).filter(Boolean);
    return { reflect: col(ri), do: col(di) };
  }

  // fetch the sheet; keep the last good copy so prompts still work offline
  // a normal Google Sheets link works: it is turned into the sheet's CSV address (the sheet must be shared as anyone with the link can view)
  function csvUrl(url){
    const m = String(url || '').match(/docs\.google\.com\/spreadsheets\/d\/([^\/?#]+)/);
    if (!m || /output=csv|tqx=out:csv/.test(url) || /\/d\/e\//.test(url)) return url;
    const gid = (String(url).match(/[#&?]gid=(\d+)/) || [])[1];
    return 'https://docs.google.com/spreadsheets/d/' + m[1] + '/gviz/tq?tqx=out:csv' + (gid ? '&gid=' + gid : '');
  }
  async function load(url){ url = csvUrl(url);
    const cached = store.get(KEY, { at: 0, reflect: [], do: [] });
    if (!url) return cached;
    try {
      const r = await fetch(url, { cache: 'no-store' });
      if (!r.ok) throw new Error(r.status);
      const p = columns(parseCSV(await r.text()));
      if (!p.reflect.length && !p.do.length) throw new Error('no reflect or do something column');
      const fresh = { at: Date.now(), ...p }; store.set(KEY, fresh); return fresh;
    } catch (e) { return Object.assign({ error: String(e.message || e) }, cached); }
  }

  // a random prompt, not one of the last few shown of that kind
  function pick(list, kind){
    if (!list || !list.length) return null;
    const used = store.get(USED + kind, []), keep = Math.min(5, Math.floor(list.length / 2));
    const fresh = list.filter(p => !used.includes(p)), pool = fresh.length ? fresh : list;
    const p = pool[Math.floor(Math.random() * pool.length)];
    store.set(USED + kind, [p].concat(used.filter(x => x !== p)).slice(0, keep));
    return p;
  }

  return { parseCSV, columns, load, pick, csvUrl };
})();
if (typeof module !== 'undefined') module.exports = PROMPTS;
