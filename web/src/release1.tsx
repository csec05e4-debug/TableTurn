import React, { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { DISH_IMAGE_FALLBACK, dishImageForSku } from "./dishImages";

type OutletRef = { id: string; name: string; company: { id: string; name: string }; soldOut: boolean };
type ApiFn = <T>(path: string, method?: string, body?: unknown) => Promise<T>;

const BRAND_ORDER = ["Bowlful", "WrapStreet", "Desi Dabba"];
const brandClass = (brand: string) => {
  const k = brand.toLowerCase().replace(/\s+/g, "");
  if (k.includes("bowlful")) return "identity-bowlful";
  if (k.includes("wrapstreet")) return "identity-wrapstreet";
  if (k.includes("desidabba")) return "identity-desidabba";
  return "";
};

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
    <div className="panel-head">
      <div><h2>Kitchen stations</h2><p className="muted">Configure outlet stations for shared-base preparation routing.</p></div>
      <span className="count">{stations.length} {stations.length === 1 ? "station" : "stations"}</span>
    </div>
    {error && <div className="panel-body-pad"><p className="error" role="alert">{error}</p></div>}
    <div className="panel-body-pad" style={{ borderBottom: "1px solid var(--line-soft)" }}>
      <form className="actions" onSubmit={submit} style={{ flexWrap: "wrap", gap: 10 }}>
        <select aria-label="Outlet" value={outletId} onChange={e => setOutletId(e.target.value)} required style={{ maxWidth: 220 }}>
          {outlets.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
        <input placeholder="Station name (e.g. Veg Mini Station)" value={name} onChange={e => setName(e.target.value)} required minLength={2} maxLength={80} style={{ flex: "1 1 220px" }} />
        <input placeholder="Code (optional)" value={code} onChange={e => setCode(e.target.value)} maxLength={32} style={{ maxWidth: 180 }} />
        <button className="primary" disabled={busy || !outletId}>{busy ? "Saving…" : "Add station"}</button>
      </form>
    </div>
    {stations.length ? stations.map(s => <div className="outlet-row" key={s.id}>
      <div className="row-name"><strong>{s.name}</strong><span>{s.outlet.name}{s.code ? ` · ${s.code}` : ""}</span></div>
      <span className="ops-status">Active</span>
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

  const orderedBrands = useMemo(
    () => [...brands].sort((a, b) => {
      const ia = BRAND_ORDER.indexOf(a);
      const ib = BRAND_ORDER.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    }),
    [brands],
  );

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
    <div className="panel-head">
      <div><h2>Switch-off list &amp; brand-day stops</h2><p className="muted">Manual Zomato/Swiggy switch-off checklist for sold-out bases and stopped brands.</p></div>
      <select aria-label="Select outlet" value={outletId} onChange={e => setOutletId(e.target.value)} style={{ maxWidth: 220 }}>
        {outlets.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
    </div>
    <div className="panel-body-pad" style={{ display: "grid", gap: 18 }}>
      {error && <p className="error" role="alert">{error}</p>}
      {notice && <p className="success-notice" role="status" style={{ marginBottom: 0 }}>{notice}</p>}
      <div>
        <h3 style={{ marginBottom: 10 }}>Daily brand controls</h3>
        <div className="actions" style={{ flexWrap: "wrap", gap: 10 }}>
          {orderedBrands.map(b => {
            const isStopped = Boolean(data?.stoppedBrands.some(s => s.brand === b));
            return <button key={b} className={isStopped ? "primary" : "secondary"} disabled={busy || !outletId} onClick={() => void toggleBrand(b, !isStopped)}>
              {b}: {isStopped ? "Stopped (Re-open)" : "Open (Stop for day)"}
            </button>;
          })}
        </div>
      </div>
      <div>
        <h3 style={{ marginBottom: 6 }}>Sold-out bases</h3>
        {data?.soldOutBases.length
          ? <div className="actions" style={{ flexWrap: "wrap", gap: 8 }}>{data.soldOutBases.map(b => <span className="status sold" key={b}><i />{b}</span>)}</div>
          : <p className="muted">No sold-out bases at this outlet.</p>}
      </div>
      <div>
        <h3 style={{ marginBottom: 8 }}>Dishes to switch off on delivery apps</h3>
        {data?.switchOffDishes.length ? data.switchOffDishes.map(d => <div className="outlet-row" key={d.id} style={{ paddingInline: 0 }}>
          <div className="row-name"><strong>{d.name} ({d.sku})</strong><span>{d.brand} · {d.reason}</span></div>
          <span className={`brand-pill ${brandClass(d.brand)}`}>{d.brand}</span>
        </div>) : <p className="muted">No dishes currently require manual switch-off.</p>}
      </div>
      {outletId && <p className="field-hint">Public guest menu link: <a href={`/menu/${outletId}`} target="_blank" rel="noreferrer" style={{ color: "var(--saffron-deep)", fontWeight: 700 }}>/menu/{outletId}</a></p>}
    </div>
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

  async function pollBatch(batchId: string, doneStatuses: string[]) {
    for (let i = 0; i < 40; i++) {
      await new Promise(r => setTimeout(r, 400));
      const latest = await api<ImportBatch>(`/imports/${batchId}`);
      setBatch(latest);
      if (doneStatuses.includes(latest.status)) return latest;
    }
    return await api<ImportBatch>(`/imports/${batchId}`);
  }

  async function stage() {
    setBusy(true); setError(""); setNotice("");
    try {
      const parsed = JSON.parse(payload);
      const res = await api<ImportBatch & { queued?: boolean }>("/imports/menu", "POST", parsed);
      setBatch(res);
      const finalBatch = res.queued || res.status === "QUEUED"
        ? await pollBatch(res.id, ["STAGED", "COMMITTED", "FAILED"])
        : res;
      setNotice(`Staged ${finalBatch.totalRows} row(s): ${finalBatch.validRows} valid, ${finalBatch.warningRows} warning(s), ${finalBatch.errorRows} error(s).`);
    } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }

  async function commit() {
    if (!batch) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const res = await api<{ imported?: number; skipped?: number; queued?: boolean; status?: string }>(`/imports/${batch.id}/commit`, "POST");
      if (res.queued || res.status === "COMMITTING") {
        setNotice("Import commit queued in background…");
        const finalBatch = await pollBatch(batch.id, ["COMMITTED", "FAILED"]);
        setNotice(finalBatch.status === "COMMITTED"
          ? `Commit complete: ${finalBatch.importedRows} imported.`
          : `Commit finished with status: ${finalBatch.status}.`);
      } else {
        setNotice(`Commit complete: ${res.imported ?? 0} imported, ${res.skipped ?? 0} skipped.`);
        setBatch(await api<ImportBatch>(`/imports/${batch.id}`));
      }
    } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }

  return <section className="panel">
    <div className="panel-head">
      <div><h2>Menu import staging</h2><p className="muted">Validate workbook rows before committing approved valid entries. Conflicts are never auto-fixed.</p></div>
    </div>
    <div className="panel-body-pad" style={{ display: "grid", gap: 14 }}>
      {error && <p className="error" role="alert">{error}</p>}
      {notice && <p className="success-notice" role="status" style={{ marginBottom: 0 }}>{notice}</p>}
      <label>Menu JSON payload
        <textarea rows={7} style={{ fontFamily: "ui-monospace, Consolas, monospace" }} value={payload} onChange={e => setPayload(e.target.value)} />
      </label>
      <div className="actions" style={{ flexWrap: "wrap" }}>
        <button className="primary" disabled={busy} onClick={() => void stage()}>Stage &amp; validate</button>
        {batch && <button className="secondary" disabled={busy || batch.validRows === 0} onClick={() => void commit()}>Commit approved valid rows</button>}
      </div>
    </div>
    {batch && <>
      <div className="panel-head" style={{ borderTop: "1px solid var(--line-soft)" }}>
        <div>
          <h3>Batch {batch.fileName} · {batch.status}</h3>
          <p className="muted">Total: {batch.totalRows} · Valid: {batch.validRows} · Warnings: {batch.warningRows} · Errors: {batch.errorRows} · Imported: {batch.importedRows}</p>
        </div>
      </div>
      {batch.rows.map(r => <div className="outlet-row" key={r.id}>
        <div className="row-name">
          <strong>{r.sheetName} #{r.rowNumber} · {r.sku || "—"} {r.name || ""}</strong>
          <span>{r.status}{r.errors.length ? ` · Errors: ${r.errors.join("; ")}` : ""}{r.warnings.length ? ` · Warnings: ${r.warnings.join("; ")}` : ""}</span>
        </div>
        <span className={`status ${r.status === "ERROR" ? "sold" : "available"}`}><i />{r.status}</span>
      </div>)}
    </>}
  </section>;
}

type ClosedDayAdjustmentDto = {
  id: string; reason: string; deltaOrders: number; deltaCancelledOrders: number;
  deltaSalesPaise: number; deltaLateOrders: number; note: string | null; adjustedBy: string; adjustedAt: string;
};
type ClosedDaySnapshotDto = {
  id: string; businessDate: string; timezone: string; totalOrders: number; cancelledOrders: number;
  totalSalesPaise: number; lateOrders: number; closedBy: string; closedAt: string;
  adjustments: ClosedDayAdjustmentDto[];
};
type DayReport = {
  date: string; timezone: string; outletId: string | null; totalOrders: number; cancelledOrders: number;
  totalSalesPaise: number; lateOrders: number; avgPrepSeconds: number | null; avgReadyToHandoverSeconds: number | null;
  bySource: Record<string, number>;
  byBrand: Record<string, { orders: number; salesPaise: number; lateOrders: number; cancelledOrders: number }>;
  closedSnapshot: ClosedDaySnapshotDto | null;
};
type HappyHourRuleDto = {
  id: string; name: string; discountType: string; discountValue: number;
  startMinute: number; endMinute: number; timezone: string; active: boolean;
};
export function ReportsPage({ outlets, api, userRole }: { outlets: OutletRef[]; api: ApiFn; userRole?: string }) {
  const isAdmin = userRole === "ADMIN";
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [outletId, setOutletId] = useState("");
  const [tz, setTz] = useState("UTC");
  const [report, setReport] = useState<DayReport | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  // Audited closed-day adjustment form (Admin only; never mutates original snapshot).
  const [adjReason, setAdjReason] = useState("");
  const [adjDeltaPaise, setAdjDeltaPaise] = useState("0");
  const [adjNote, setAdjNote] = useState("");

  // Configurable Happy Hour panel (Admin only; inactive by default).
  const [hhEnabled, setHhEnabled] = useState(false);
  const [hhRules, setHhRules] = useState<HappyHourRuleDto[]>([]);
  const [hhName, setHhName] = useState("");
  const [hhType, setHhType] = useState<"PERCENT" | "FIXED_PAISE">("PERCENT");
  const [hhValue, setHhValue] = useState("10");

  async function load() {
    try {
      const qs = new URLSearchParams({ date, tz });
      if (outletId) qs.set("outletId", outletId);
      setReport(await api<DayReport>(`/reports/day?${qs.toString()}`));
      setError("");
    } catch (e) { setError(errText(e)); }
  }
  async function loadHappyHour() {
    if (!isAdmin) return;
    try {
      const res = await api<{ featureEnabled: boolean; rules: HappyHourRuleDto[] }>("/happy-hour/rules");
      setHhEnabled(Boolean(res.featureEnabled));
      setHhRules(Array.isArray(res.rules) ? res.rules : []);
    } catch { /* non-blocking when unavailable */ }
  }
  useEffect(() => { void load(); }, [date, outletId, tz]);
  useEffect(() => { void loadHappyHour(); }, [isAdmin]);

  async function closeDay() {
    setBusy(true); setError(""); setNotice("");
    try {
      await api("/reports/day/close", "POST", { date, tz, ...(outletId ? { outletId } : {}) });
      setNotice(`Business day ${date} closed and locked as an immutable snapshot.`);
      await load();
    } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  }

  async function submitAdjustment(e: FormEvent) {
    e.preventDefault();
    if (!report?.closedSnapshot) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await api(`/reports/closed-days/${report.closedSnapshot.id}/adjustments`, "POST", {
        reason: adjReason.trim(),
        deltaSalesPaise: Number(adjDeltaPaise) || 0,
        ...(adjNote.trim() ? { note: adjNote.trim() } : {}),
      });
      setAdjReason(""); setAdjDeltaPaise("0"); setAdjNote("");
      setNotice("Audited adjustment recorded. Original closing snapshot remains unchanged.");
      await load();
    } catch (err) { setError(errText(err)); } finally { setBusy(false); }
  }

  async function createHappyHourRule(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      await api("/happy-hour/rules", "POST", {
        name: hhName.trim(),
        discountType: hhType,
        discountValue: Number(hhValue) || 10,
        startMinute: 900,
        endMinute: 1080,
        timezone: tz,
        active: false,
      });
      setHhName("");
      setNotice("Happy Hour rule saved as INACTIVE pending client approval.");
      await loadHappyHour();
    } catch (err) { setError(errText(err)); } finally { setBusy(false); }
  }

  async function toggleHappyHourRule(rule: HappyHourRuleDto) {
    setBusy(true); setError("");
    try {
      await api(`/happy-hour/rules/${rule.id}`, "PATCH", { active: !rule.active });
      await loadHappyHour();
    } catch (err) { setError(errText(err)); } finally { setBusy(false); }
  }

  const maxBrandSales = report
    ? Math.max(1, ...Object.values(report.byBrand).map(s => s.salesPaise))
    : 1;

  return <div className="ops-stack">
    <section className="panel">
      <div className="panel-head" style={{ flexWrap: "wrap" }}>
        <div><h2>Daily summary report</h2><p className="muted">Outlet or group summary, orders, sales, late/cancelled counts, and immutable day closing.</p></div>
        <div className="actions" style={{ flexWrap: "wrap" }}>
          <input type="date" value={date} onChange={e => setDate(e.target.value)} aria-label="Report date" style={{ width: "auto" }} />
          <select value={tz} onChange={e => setTz(e.target.value)} aria-label="Business timezone" style={{ width: "auto" }}>
            <option value="UTC">UTC</option>
            <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
          </select>
          <select value={outletId} onChange={e => setOutletId(e.target.value)} aria-label="Filter outlet" style={{ width: "auto", minWidth: 180 }}>
            <option value="">Combined group (all outlets)</option>
            {outlets.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
          {report && !report.closedSnapshot && (
            <button className="secondary" disabled={busy} onClick={() => void closeDay()}>
              {busy ? "Closing…" : "Close day"}
            </button>
          )}
        </div>
      </div>
      <div className="panel-body-pad">
        {error && <p className="error" role="alert">{error}</p>}
        {notice && <p className="success-notice" role="status">{notice}</p>}
        {report?.closedSnapshot && (
          <p className="success-notice" role="status">
            Closed snapshot locked by {report.closedSnapshot.closedBy} on {new Date(report.closedSnapshot.closedAt).toLocaleString()} ({report.closedSnapshot.timezone}).
            {report.closedSnapshot.adjustments.length > 0 ? ` · ${report.closedSnapshot.adjustments.length} audited adjustment(s).` : ""}
          </p>
        )}
        {!report && !error && <div className="metrics"><div className="cm-skeleton" /><div className="cm-skeleton" /><div className="cm-skeleton" /></div>}
        {report && <>
          <div className="metrics" style={{ marginTop: 0 }}>
            <div className="metric"><span className="metric-icon">#</span><span className="metric-value">{report.totalOrders}</span><span className="metric-label">Orders</span></div>
            <div className="metric"><span className="metric-icon">₹</span><span className="metric-value">{formatRs(report.totalSalesPaise)}</span><span className="metric-label">Sales</span></div>
            <div className="metric"><span className="metric-icon">!</span><span className="metric-value">{report.lateOrders}</span><span className="metric-label">Late orders</span></div>
            <div className="metric"><span className="metric-icon">×</span><span className="metric-value">{report.cancelledOrders}</span><span className="metric-label">Cancelled</span></div>
          </div>
          <p className="field-hint">
            Avg prep: {report.avgPrepSeconds === null ? "—" : `${report.avgPrepSeconds}s`}
            {" · "}Avg ready-to-handover: {report.avgReadyToHandoverSeconds === null ? "—" : `${report.avgReadyToHandoverSeconds}s`}
            {" · "}Sources: {Object.keys(report.bySource).length ? Object.entries(report.bySource).map(([k, v]) => `${k}: ${v}`).join(" · ") : "—"}
          </p>
        </>}
      </div>
      {report && <>
        <div className="panel-head" style={{ borderTop: "1px solid var(--line-soft)" }}>
          <h3>Performance by brand</h3>
        </div>
        {Object.keys(report.byBrand).length ? Object.entries(report.byBrand).map(([b, stats]) => (
          <div className="cm-chart-row" key={b}>
            <div className="cm-chart-meta">
              <strong>{b}</strong>
              <span className="muted">{stats.orders} orders · {formatRs(stats.salesPaise)} · {stats.lateOrders} late · {stats.cancelledOrders} cancelled</span>
            </div>
            <div className="cm-bar-track" aria-hidden="true">
              <div className="cm-bar-fill" style={{ width: `${Math.max(4, Math.round((stats.salesPaise / maxBrandSales) * 100))}%` }} />
            </div>
          </div>
        )) : <p className="empty">No orders recorded for this date.</p>}
      </>}
      {report?.closedSnapshot && (
        <div className="panel-body-pad" style={{ borderTop: "1px solid var(--line-soft)", display: "grid", gap: 10 }}>
          <h3>Closed-day audited adjustments</h3>
          {report.closedSnapshot.adjustments.length ? report.closedSnapshot.adjustments.map(a => (
            <div className="outlet-row" key={a.id}>
              <div className="row-name">
                <strong>{a.reason}</strong>
                <span>Sales delta: {formatRs(a.deltaSalesPaise)} · By {a.adjustedBy} · {new Date(a.adjustedAt).toLocaleString()}{a.note ? ` · ${a.note}` : ""}</span>
              </div>
            </div>
          )) : <p className="field-hint">No adjustments recorded. Original snapshot figures remain unchanged.</p>}
          {isAdmin && (
            <form onSubmit={e => void submitAdjustment(e)} className="actions" style={{ flexWrap: "wrap" }}>
              <input value={adjReason} onChange={e => setAdjReason(e.target.value)} placeholder="Adjustment reason" required minLength={3} aria-label="Adjustment reason" />
              <input type="number" step="1" value={adjDeltaPaise} onChange={e => setAdjDeltaPaise(e.target.value)} placeholder="Sales delta (paise)" aria-label="Sales delta paise" style={{ width: 150 }} />
              <input value={adjNote} onChange={e => setAdjNote(e.target.value)} placeholder="Optional note" aria-label="Adjustment note" />
              <button className="secondary" disabled={busy}>Record adjustment</button>
            </form>
          )}
        </div>
      )}
    </section>

    {isAdmin && (
      <section className="panel">
        <div className="panel-head" style={{ flexWrap: "wrap" }}>
          <div>
            <h2>Happy Hour configuration</h2>
            <p className="muted">Rules default to inactive and only apply when ENABLE_HAPPY_HOUR=true after client approval.</p>
          </div>
          <span className={`status ${hhEnabled ? "available" : "sold"}`}><i />{hhEnabled ? "Enabled" : "Disabled"}</span>
        </div>
        <div className="panel-body-pad" style={{ display: "grid", gap: 12 }}>
          <form onSubmit={e => void createHappyHourRule(e)} className="actions" style={{ flexWrap: "wrap" }}>
            <input value={hhName} onChange={e => setHhName(e.target.value)} placeholder="Rule name (saved inactive)" required aria-label="Happy Hour rule name" />
            <select value={hhType} onChange={e => setHhType(e.target.value as "PERCENT" | "FIXED_PAISE")} aria-label="Discount type" style={{ width: "auto" }}>
              <option value="PERCENT">Percent (%)</option>
              <option value="FIXED_PAISE">Fixed (paise)</option>
            </select>
            <input type="number" min={1} value={hhValue} onChange={e => setHhValue(e.target.value)} aria-label="Discount value" style={{ width: 100 }} />
            <button className="secondary" disabled={busy}>Save inactive rule</button>
          </form>
          {hhRules.length ? hhRules.map(r => (
            <div className="outlet-row" key={r.id}>
              <div className="row-name">
                <strong>{r.name}</strong>
                <span>{r.discountType === "PERCENT" ? `${r.discountValue}% off` : `${formatRs(r.discountValue)} off`} · {r.timezone} · {r.active ? "Active" : "Inactive"}</span>
              </div>
              <button className="secondary" disabled={busy} onClick={() => void toggleHappyHourRule(r)}>
                {r.active ? "Deactivate" : "Activate"}
              </button>
            </div>
          )) : <p className="field-hint">No Happy Hour rules configured yet.</p>}
        </div>
      </section>
    )}
  </div>;
}

type PublicMenuItem = {
  id: string; sku: string; brand: string; name: string; isVeg: boolean; prepMinutes: number; sitePricePaise: number | null;
};
type PublicMenu = {
  outlet: { id: string; name: string; company: string };
  brands: string[];
  items: PublicMenuItem[];
};
export function GuestMenuPage({ outletId }: { outletId: string }) {
  const [menu, setMenu] = useState<PublicMenu | null>(null);
  const [error, setError] = useState("");
  const [activeBrand, setActiveBrand] = useState("All");
  const [selectedDish, setSelectedDish] = useState<PublicMenuItem | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    fetch(`/api/v1/public/outlets/${encodeURIComponent(outletId)}/menu`)
      .then(async r => { const d = await r.json(); if (!r.ok) throw new Error(d.error || "Menu unavailable."); return d as PublicMenu; })
      .then(setMenu)
      .catch(e => setError(errText(e)));
  }, [outletId]);

  useEffect(() => {
    if (selectedDish && dialogRef.current && !dialogRef.current.open) {
      dialogRef.current.showModal();
    }
  }, [selectedDish]);

  const orderedBrands = useMemo(() => {
    const raw = menu?.brands || [];
    return [...raw].sort((a, b) => {
      const ia = BRAND_ORDER.indexOf(a);
      const ib = BRAND_ORDER.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  }, [menu]);

  const visibleItems = useMemo(() => {
    const list = menu?.items || [];
    if (activeBrand === "All") return list;
    return list.filter(i => i.brand === activeBrand);
  }, [menu, activeBrand]);

  const selectedImg = selectedDish ? dishImageForSku(selectedDish.sku) : null;

  return <main className="guest-shell">
    <section className="guest-hero">
      <span className="kicker">TableTurn · Culinary Motion</span>
      <h1>{menu ? menu.outlet.name : "Freshly crafted menus"}</h1>
      <p>
        {menu
          ? `${menu.outlet.company} · Open brands: ${orderedBrands.length ? orderedBrands.join(" · ") : "None currently open"}`
          : "Loading today’s live kitchen availability…"}
      </p>
    </section>

    {error && <p className="error" role="alert" style={{ marginBottom: 18 }}>{error}</p>}

    {!menu && !error && (
      <div className="dish-grid">
        <div className="cm-skeleton" style={{ height: 260 }} />
        <div className="cm-skeleton" style={{ height: 260 }} />
        <div className="cm-skeleton" style={{ height: 260 }} />
      </div>
    )}

    {menu && <>
      {orderedBrands.length > 0 && (
        <div className="guest-brand-tabs" role="tablist" aria-label="Filter by brand">
          {["All", ...orderedBrands].map(b => (
            <button
              key={b}
              role="tab"
              aria-selected={activeBrand === b}
              className={`guest-tab${activeBrand === b ? " active" : ""}`}
              onClick={() => setActiveBrand(b)}
            >
              {b}
            </button>
          ))}
        </div>
      )}

      {visibleItems.length ? (
        <div className="dish-grid">
          {visibleItems.map(item => {
            const img = dishImageForSku(item.sku);
            return (
              <button
                type="button"
                className="dish-card"
                key={item.id}
                onClick={() => setSelectedDish(item)}
              >
                <div className="dish-card-media">
                  <img
                    src={img.src}
                    alt={img.alt}
                    className={img.src === DISH_IMAGE_FALLBACK ? "is-fallback" : undefined}
                    loading="lazy"
                    decoding="async"
                    onError={e => {
                      if (e.currentTarget.src.endsWith(DISH_IMAGE_FALLBACK)) return;
                      e.currentTarget.classList.add("is-fallback");
                      e.currentTarget.src = DISH_IMAGE_FALLBACK;
                    }}
                  />
                  <span className="dish-badge">
                    <span className={`veg-dot ${item.isVeg ? "veg" : "nonveg"}`} />
                    {item.isVeg ? "Veg" : "Non-veg"}
                  </span>
                </div>
                <div className="dish-card-body">
                  <div className="dish-card-top">
                    <h3>{item.name}</h3>
                    <span className="dish-price">{formatRs(item.sitePricePaise)}</span>
                  </div>
                  <div className="dish-meta">
                    <span className={`brand-pill ${brandClass(item.brand)}`}>{item.brand}</span>
                    <span>~{item.prepMinutes} min</span>
                    <span>{item.sku}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <section className="panel"><p className="empty">No approved dishes are currently available for this selection.</p></section>
      )}
    </>}

    <dialog
      ref={dialogRef}
      className="dish-dialog"
      onClose={() => setSelectedDish(null)}
    >
      {selectedDish && selectedImg && (
        <>
          <div className="dish-dialog-media">
            <img
              src={selectedImg.src}
              alt={selectedImg.alt}
              className={selectedImg.src === DISH_IMAGE_FALLBACK ? "is-fallback" : undefined}
              onError={e => {
                if (e.currentTarget.src.endsWith(DISH_IMAGE_FALLBACK)) return;
                e.currentTarget.classList.add("is-fallback");
                e.currentTarget.src = DISH_IMAGE_FALLBACK;
              }}
            />
          </div>
          <div className="dish-dialog-body">
            <div className="dish-card-top">
              <span className={`brand-pill ${brandClass(selectedDish.brand)}`}>{selectedDish.brand}</span>
              <span className="dish-price" style={{ fontSize: 20 }}>{formatRs(selectedDish.sitePricePaise)}</span>
            </div>
            <h2>{selectedDish.name}</h2>
            <p className="muted">
              {selectedDish.isVeg ? "Vegetarian" : "Non-vegetarian"} · SKU {selectedDish.sku} · Estimated prep ~{selectedDish.prepMinutes} min
            </p>
            <div className="actions" style={{ justifyContent: "flex-end", marginTop: 6 }}>
              <button type="button" className="secondary" onClick={() => dialogRef.current?.close()}>Close</button>
            </div>
          </div>
        </>
      )}
    </dialog>
  </main>;
}
