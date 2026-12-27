import React, { FormEvent, useEffect, useState } from "react";

type OutletRef = { id: string; name: string; company: { id: string; name: string }; soldOut: boolean };
type ApiFn = <T>(path: string, method?: string, body?: unknown) => Promise<T>;

const errText = (err: unknown) => (err instanceof Error ? err.message : "Something went wrong.");
const formatRs = (paise: number | null | undefined) =>
  typeof paise === "number" ? `₹${(paise / 100).toFixed(2)}` : "—";

type Station = { id: string; name: string; code: string | null; outletId: string; outlet: { name: string } };
export function StationsPage({ outlets, api }: { outlets: OutletRef[]; api: ApiFn }) {
  const [stations, setStations] = useState<Station[]>([]);
  const [outletId, setOutletId] = useState(outlets[0]?.id || "");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const qs = outletId ? `?outletId=${encodeURIComponent(outletId)}` : "";
      setStations(await api<Station[]>(`/stations${qs}`));
      setError("");
    } catch (e) { setError(errText(e)); }
  }
  useEffect(() => { void load(); }, [outletId]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!outletId || !name.trim()) return;
    setBusy(true); setError("");
    try {
      await api("/stations", "POST", { outletId, name: name.trim(), code: code.trim() || undefined });
      setName(""); setCode("");
      await load();
    } catch (err) { setError(errText(err)); } finally { setBusy(false); }
  }

  return <section className="panel">
    <div className="panel-head"><div><h2>Kitchen stations</h2><p className="muted">Configure outlet stations for shared-base preparation routing.</p></div><span className="count">{stations.length} stations</span></div>
    {error && <p className="error" role="alert">{error}</p>}
    <form className="actions" onSubmit={submit} style={{ marginBottom: 16, flexWrap: "wrap", gap: 8 }}>
      <select aria-label="Outlet" value={outletId} onChange={e => setOutletId(e.target.value)} required>
        {outlets.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
      <input placeholder="Station name (e.g. Veg Mini Station)" value={name} onChange={e => setName(e.target.value)} required minLength={2} maxLength={80} />
      <input placeholder="Code (optional)" value={code} onChange={e => setCode(e.target.value)} maxLength={32} />
      <button className="primary" disabled={busy || !outletId}>{busy ? "Saving…" : "Add station"}</button>
    </form>
    {stations.length ? stations.map(s => <div className="outlet-row" key={s.id}>
      <div className="row-name"><strong>{s.name}</strong><span>{s.outlet.name}{s.code ? ` · ${s.code}` : ""}</span></div>
    </div>) : <p className="empty">No stations configured for this outlet yet.</p>}
  </section>;
}

type SwitchOffData = {
  outlet: { id: string; name: string };
  soldOutBases: string[];
  stoppedBrands: { brand: string; reason: string | null; stoppedAt: string | null }[];
  switchOffDishes: { id: string; sku: string; brand: string; name: string; reason: string }[];
};
export function SwitchOffPage({ outlets, brands, api }: { outlets: OutletRef[]; brands: string[]; api: ApiFn }) {
  const [outletId, setOutletId] = useState(outlets[0]?.id || "");
  const [data, setData] = useState<SwitchOffData | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function load(id = outletId) {
    if (!id) return;
    try {
      setData(await api<SwitchOffData>(`/outlets/${encodeURIComponent(id)}/switch-off-list`));
      setError("");
    } catch (e) { setError(errText(e)); }
  }
  useEffect(() => { void load(); }, [outletId]);

  async function toggleBrand(brandName: string, stopped: boolean) {
    setBusy(true); setError(""); setNotice("");
    try {
      await api(`/outlets/${encodeURIComponent(outletId)}/brands/${encodeURIComponent(brandName)}/status`, "PUT", {
        stopped,
        reason: stopped ? "Stopped for the day from console" : undefined,
      });
      setNotice(`${brandName} ${stopped ? "stopped for the day" : "re-opened"} at ${data?.outlet.name || "outlet"}.`);
      await load();
    } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }

  return <section className="panel">
    <div className="panel-head"><div><h2>Switch-off list &amp; brand-day stops</h2><p className="muted">Manual Zomato/Swiggy switch-off checklist for sold-out bases and stopped brands.</p></div>
      <select aria-label="Select outlet" value={outletId} onChange={e => setOutletId(e.target.value)}>
        {outlets.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
    </div>
    {error && <p className="error" role="alert">{error}</p>}
    {notice && <p className="field-hint" role="status">{notice}</p>}
    <h3>Daily brand controls</h3>
    <div className="actions" style={{ flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
      {brands.map(b => {
        const isStopped = Boolean(data?.stoppedBrands.some(s => s.brand === b));
        return <button key={b} className={isStopped ? "primary" : "secondary"} disabled={busy || !outletId} onClick={() => void toggleBrand(b, !isStopped)}>
          {b}: {isStopped ? "Stopped (Re-open)" : "Open (Stop for day)"}
        </button>;
      })}
    </div>
    <h3>Sold-out bases</h3>
    {data?.soldOutBases.length ? <ul>{data.soldOutBases.map(b => <li key={b}>{b}</li>)}</ul> : <p className="muted">No sold-out bases at this outlet.</p>}
    <h3>Dishes to switch off on delivery apps</h3>
    {data?.switchOffDishes.length ? data.switchOffDishes.map(d => <div className="outlet-row" key={d.id}>
      <div className="row-name"><strong>{d.name} ({d.sku})</strong><span>{d.brand} · {d.reason}</span></div>
    </div>) : <p className="empty">No dishes currently require manual switch-off.</p>}
    {outletId && <p className="field-hint">Public guest menu link: <a href={`/menu/${outletId}`} target="_blank" rel="noreferrer">/menu/{outletId}</a></p>}
  </section>;
}

type ImportBatch = {
  id: string; fileName: string; status: string; totalRows: number; validRows: number; warningRows: number; errorRows: number; importedRows: number;
  rows: { id: string; sheetName: string; rowNumber: number; sku: string | null; name: string | null; status: string; errors: string[]; warnings: string[] }[];
};
export function ImportsPage({ api }: { api: ApiFn }) {
  const [payload, setPayload] = useState('{\n  "fileName": "menu-batch.json",\n  "bases": [],\n  "dishes": []\n}');
  const [batch, setBatch] = useState<ImportBatch | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function stage() {
    setBusy(true); setError(""); setNotice("");
    try {
      const parsed = JSON.parse(payload);
      const res = await api<ImportBatch>("/imports/menu", "POST", parsed);
      setBatch(res);
      setNotice(`Staged ${res.totalRows} row(s): ${res.validRows} valid, ${res.warningRows} warning(s), ${res.errorRows} error(s).`);
    } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }

  async function commit() {
    if (!batch) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const res = await api<{ imported: number; skipped: number }>(`/imports/${batch.id}/commit`, "POST");
      setNotice(`Commit complete: ${res.imported} imported, ${res.skipped} skipped.`);
      setBatch(await api<ImportBatch>(`/imports/${batch.id}`));
    } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }

  return <section className="panel">
    <div className="panel-head"><div><h2>Menu import staging</h2><p className="muted">Validate workbook rows before committing approved valid entries. Conflicts are never auto-fixed.</p></div></div>
    {error && <p className="error" role="alert">{error}</p>}
    {notice && <p className="field-hint" role="status">{notice}</p>}
    <label>Menu JSON payload
      <textarea rows={7} style={{ width: "100%", fontFamily: "monospace", marginTop: 6 }} value={payload} onChange={e => setPayload(e.target.value)} />
    </label>
    <div className="actions" style={{ marginTop: 10 }}>
      <button className="primary" disabled={busy} onClick={() => void stage()}>Stage &amp; validate</button>
      {batch && <button className="secondary" disabled={busy || batch.validRows === 0} onClick={() => void commit()}>Commit approved valid rows</button>}
    </div>
    {batch && <div style={{ marginTop: 16 }}>
      <h3>Batch {batch.fileName} · {batch.status}</h3>
      <p className="muted">Total: {batch.totalRows} · Valid: {batch.validRows} · Warnings: {batch.warningRows} · Errors: {batch.errorRows} · Imported: {batch.importedRows}</p>
      {batch.rows.map(r => <div className="outlet-row" key={r.id}>
        <div className="row-name">
          <strong>{r.sheetName} #{r.rowNumber} · {r.sku || "—"} {r.name || ""}</strong>
          <span>{r.status}{r.errors.length ? ` · Errors: ${r.errors.join("; ")}` : ""}{r.warnings.length ? ` · Warnings: ${r.warnings.join("; ")}` : ""}</span>
        </div>
      </div>)}
    </div>}
  </section>;
}

type DayReport = {
  date: string; outletId: string | null; totalOrders: number; totalSalesPaise: number; lateOrders: number;
  avgPrepSeconds: number | null; avgReadyToHandoverSeconds: number | null;
  bySource: Record<string, number>;
  byBrand: Record<string, { orders: number; salesPaise: number; lateOrders: number }>;
};
export function ReportsPage({ outlets, api }: { outlets: OutletRef[]; api: ApiFn }) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [outletId, setOutletId] = useState("");
  const [report, setReport] = useState<DayReport | null>(null);
  const [error, setError] = useState("");

  async function load() {
    try {
      const qs = new URLSearchParams({ date });
      if (outletId) qs.set("outletId", outletId);
      setReport(await api<DayReport>(`/reports/day?${qs.toString()}`));
      setError("");
    } catch (e) { setError(errText(e)); }
  }
  useEffect(() => { void load(); }, [date, outletId]);

  return <section className="panel">
    <div className="panel-head"><div><h2>Daily summary report</h2><p className="muted">Orders, sales, late count, prep time, and ready-to-handover averages.</p></div>
      <div className="actions">
        <input type="date" value={date} onChange={e => setDate(e.target.value)} aria-label="Report date" />
        <select value={outletId} onChange={e => setOutletId(e.target.value)} aria-label="Filter outlet">
          <option value="">All accessible outlets</option>
          {outlets.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      </div>
    </div>
    {error && <p className="error" role="alert">{error}</p>}
    {report && <>
      <div className="metrics" style={{ marginTop: 12 }}>
        <div className="metric"><span className="metric-value">{report.totalOrders}</span><span className="metric-label">Orders</span></div>
        <div className="metric"><span className="metric-value">{formatRs(report.totalSalesPaise)}</span><span className="metric-label">Sales</span></div>
        <div className="metric"><span className="metric-value">{report.lateOrders}</span><span className="metric-label">Late orders</span></div>
      </div>
      <p className="field-hint">Avg prep: {report.avgPrepSeconds === null ? "—" : `${report.avgPrepSeconds}s`} · Avg ready-to-handover: {report.avgReadyToHandoverSeconds === null ? "—" : `${report.avgReadyToHandoverSeconds}s`}</p>
      <h3>By brand</h3>
      {Object.keys(report.byBrand).length ? Object.entries(report.byBrand).map(([b, stats]) => <div className="outlet-row" key={b}>
        <div className="row-name"><strong>{b}</strong><span>{stats.orders} orders · {formatRs(stats.salesPaise)} · {stats.lateOrders} late</span></div>
      </div>) : <p className="empty">No orders recorded for this date.</p>}
    </>}
  </section>;
}

type PublicMenu = {
  outlet: { id: string; name: string; company: string };
  brands: string[];
  items: { id: string; sku: string; brand: string; name: string; isVeg: boolean; prepMinutes: number; sitePricePaise: number | null }[];
};
export function GuestMenuPage({ outletId }: { outletId: string }) {
  const [menu, setMenu] = useState<PublicMenu | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    fetch(`/api/v1/public/outlets/${encodeURIComponent(outletId)}/menu`)
      .then(async r => { const d = await r.json(); if (!r.ok) throw new Error(d.error || "Menu unavailable."); return d as PublicMenu; })
      .then(setMenu)
      .catch(e => setError(errText(e)));
  }, [outletId]);

  return <main className="content" style={{ maxWidth: 880, margin: "0 auto", padding: 24 }}>
    <span className="eyebrow">GUEST MENU</span>
    <h1>{menu ? `${menu.outlet.name} · ${menu.outlet.company}` : "Loading menu…"}</h1>
    {error && <p className="error" role="alert">{error}</p>}
    {menu && <>
      <p className="muted">Open brands: {menu.brands.length ? menu.brands.join(", ") : "None currently open"}</p>
      {menu.items.length ? menu.items.map(item => <div className="outlet-row" key={item.id}>
        <div className="row-name"><strong>{item.name}</strong><span>{item.brand} · {item.isVeg ? "Veg" : "Non-veg"} · ~{item.prepMinutes} min</span></div>
        <strong>{formatRs(item.sitePricePaise)}</strong>
      </div>) : <p className="empty">No approved dishes are currently available at this outlet.</p>}
    </>}
  </main>;
}
