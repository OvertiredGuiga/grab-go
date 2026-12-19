/* Civic route evidence demo. Fictitious public route; no external I/O. */
(function(root) {
  "use strict";
  const schema = "civic-route-evidence/v1";
  const sites = ["P1","P2","P3"];
  const indicators = ["crossing","sidewalk","lighting"];
  const values = ["good","issue","not_observed"];
  const fields = ["observation_id","site_id","indicator","window","value","reference"];
  const limit = 24;
  const safeId = /^[A-Za-z0-9][A-Za-z0-9-]{2,63}$/;
  const safeRef = /^[A-Z0-9][A-Z0-9-]{1,31}$/;
  const own = (v,k) => Object.prototype.hasOwnProperty.call(v,k);
  const object = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
  function fail(code) { const e = new Error(code); e.code = code; throw e; }
  function exact(v, keys) {
    return object(v) && Object.keys(v).length === keys.length && keys.every(k=>own(v,k));
  }
  function validWindow(v) {
    if (typeof v !== "string" || !/^\d{4}-\d\d-\d\d(?: (?:AM|PM))?$/.test(v)) return false;
    const date = v.slice(0,10), d = new Date(date + "T00:00:00.000Z");
    return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === date;
  }
  function observation(v) {
    if (!exact(v,fields) || typeof v.observation_id !== "string" || !safeId.test(v.observation_id) ||
        !sites.includes(v.site_id) || !indicators.includes(v.indicator) || !validWindow(v.window) ||
        !values.includes(v.value) || typeof v.reference !== "string" || !safeRef.test(v.reference)) fail("invalidObservation");
    return Object.fromEntries(fields.map(k=>[k,v[k]]));
  }
  function batch(v) {
    if (!exact(v,["schema","batch_id","observations"]) || v.schema !== schema || typeof v.batch_id !== "string" ||
        !safeId.test(v.batch_id) || !Array.isArray(v.observations) || !v.observations.length ||
        v.observations.length>limit) fail("invalidBatch");
    const rows = v.observations.map(observation);
    if (new Set(rows.map(r=>r.observation_id)).size!==rows.length) fail("duplicateWithinBatch");
    return {schema,batch_id:v.batch_id,observations:rows.sort((a,b)=>a.observation_id < b.observation_id ? -1 : a.observation_id > b.observation_id ? 1 : 0)};
  }
  function createLedger(saved=[]) {
    const received = new Map(), records = new Map();
    function ingest(raw) {
      const normalized = batch(raw);
      normalized.observations.forEach(Object.freeze);
      Object.freeze(normalized.observations);
      Object.freeze(normalized);
      const serialized = JSON.stringify(normalized);
      if (received.has(normalized.batch_id)) {
        if (received.get(normalized.batch_id).serialized!==serialized) fail("batchCollision");
        return {kind:"replay", added:0, batch:normalized};
      }
      for (const row of normalized.observations) {
        const before = records.get(row.observation_id);
        if (before && JSON.stringify(before.row)!==JSON.stringify(row)) fail("observationCollision");
      }
      let added=0;
      for (const row of normalized.observations) {
        if (!records.has(row.observation_id)) {
          records.set(row.observation_id,{row,batch_id:normalized.batch_id});
          added++;
        }
      }
      received.set(normalized.batch_id,{serialized,batch:normalized});
      return {kind:"accepted",added,batch:normalized};
    }
    function report() {
      const map=new Map();
      for (const {row:r,batch_id} of records.values()) {
        const key=[r.site_id,r.indicator,r.window].join("|");
        if (!map.has(key)) map.set(key,{site_id:r.site_id,indicator:r.indicator,window:r.window,good:0,issue:0,not_observed:0, rows:[]});
        const g=map.get(key);
        g[r.value]++;
        g.rows.push({...r,batch_id});
      }
      const groups=[...map.values()].sort((a,b)=>a.site_id.localeCompare(b.site_id)||a.indicator.localeCompare(b.indicator)||a.window.localeCompare(b.window));
      for (const g of groups) {
        g.conflict=Boolean(g.good&&g.issue);
        g.state=g.conflict?"conflict":g.issue?"issue":g.good?"good":"not_observed";
      }
      const rows=groups.flatMap(g=>g.rows.map(row=>({...row,conflict_in_group:g.conflict})));
      return {groups,rows, batches:received.size, conflicts:groups.filter(g=>g.conflict).length};
    }
    const save=()=>[...received.values()].map(v=>v.batch);
    for (const raw of saved) ingest(raw);
    return {ingest,report,save};
  }
  function csv(rows) {
    const headers=["batch_id", ...fields, "conflict_in_group"];
    const quote = v => '"' + String(v ?? "").replace(/"/g,'""') + '"';
    return [headers.join(","),...rows.map(r=>headers.map(k=>quote(r[k])).join(","))].join("\r\n")+"\r\n";
  }
  const api={schema,sites,indicators,values,limit,observation,batch,createLedger,csv};
  root.CivicRoute=api;
  if (typeof module==="object" && module.exports) module.exports=api;
})(globalThis);
