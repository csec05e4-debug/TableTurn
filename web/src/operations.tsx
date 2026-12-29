import React, { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { BrandMark, Icon } from "./illustrations";

export type OutletRef = { id: string; name: string; company: { id: string; name: string }; soldOut: boolean };
export type OrderStatus = "NEW" | "IN_KITCHEN" | "READY_TO_PACK" | "PACKED" | "HANDED_OVER";
export type OrderSource = "DIRECT" | "PHONE" | "ZOMATO" | "SWIGGY";
export type PromiseState = "on-track" | "due-soon" | "overdue" | "done";

export type OrderItemDto = {
  id: string;
  name: string;
  quantity: number;
  isVeg: boolean;
  prepMinutes: number;
  station: string;
  packed: boolean;
  packedAt: string | null;
};

export type StationTicketDto = {
  id: string;
  orderId: string;
  station: string;
  baseName: string;
  dishName: string;
  quantity: number;
  brandName: string;
  promisedAt: string;
  ready: boolean;
  readyAt: string | null;
  promiseState: PromiseState;
  remainingMinutes: number;
  order?: {
    id: string;
    orderNumber: string;
    source: OrderSource;
    appOrderNo: string | null;
    status: OrderStatus;
    outlet: { name: string };
  };
};

export type OrderDto = {
  id: string;
  orderNumber: string;
  source: OrderSource;
  appOrderNo: string | null;
  status: OrderStatus;
  handoverCodeMasked: string;
  handoverCode?: string;
  handoverAttempts: number;
  handoverLocked: boolean;
  lateDecision?: string | null;
  promisedAt: string;
  readyAt: string | null;
  packedAt: string | null;
  packedBy: string | null;
  handedOverAt: string | null;
  readyToHandoverSec: number | null;
  createdAt: string;
  promiseState: PromiseState;
  remainingMinutes: number;
  outlet: OutletRef;
  brand: { id: string; name: string };
  items: OrderItemDto[];
  tickets: StationTicketDto[];
  label: {
    brand: string;
    orderNumber: string;
    source: OrderSource;
    appOrderNo: string | null;
    maskedCode: string;
    outletName: string;
    isVeg: boolean;
    items: { name: string; quantity: number; isVeg: boolean; packed: boolean }[];
    packedAt: string | null;
    packedBy: string | null;
  };
};

type ApiFn = <T>(path: string, method?: string, body?: unknown) => Promise<T>;
const BRANDS = ["Bowlful", "WrapStreet", "Desi Dabba"];
const SOURCES: OrderSource[] = ["DIRECT", "PHONE", "ZOMATO", "SWIGGY"];
const brandClass = (name: string) =>
  name === "Bowlful" ? "identity-bowlful" : name === "WrapStreet" ? "identity-wrapstreet" : "identity-desidabba";
const statusLabel = (s: OrderStatus) =>
  s === "NEW" ? "New" : s === "IN_KITCHEN" ? "In kitchen" : s === "READY_TO_PACK" ? "Ready to pack" : s === "PACKED" ? "Packed" : "Handed over";
const formatTime = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const msg = (e: unknown) => e instanceof Error ? e.message : "Something went wrong.";

function PromiseBadge({ state, promisedAt, remainingMinutes }: { state: PromiseState; promisedAt: string; remainingMinutes: number }) {
  if (state === "done") return <span className="promise-badge done">Completed</span>;
  const label = state === "overdue"
    ? `Late ${Math.abs(remainingMinutes)}m · ${formatTime(promisedAt)}`
    : state === "due-soon"
      ? `Due ${Math.max(0, remainingMinutes)}m · ${formatTime(promisedAt)}`
      : `Ready ${formatTime(promisedAt)} (${remainingMinutes}m)`;
  return <span className={"promise-badge " + state}>{label}</span>;
}

function CreateOrderDialog({ outlets, brands, api, close, onCreated }: {
  outlets: OutletRef[];
  brands: string[];
  api: ApiFn;
  close: () => void;
  onCreated: (order: OrderDto) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [source, setSource] = useState<OrderSource>("DIRECT");
  const [outletId, setOutletId] = useState(outlets[0]?.id || "");
  const [brand, setBrand] = useState(brands[0] || "Bowlful");
  const [baseName, setBaseName] = useState("Veg Mini");
  const [itemName, setItemName] = useState("Veg Mini Bowl");
  const [quantity, setQuantity] = useState(1);
  const [prepMinutes, setPrepMinutes] = useState(15);
  const [appOrderNo, setAppOrderNo] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { ref.current?.showModal(); }, []);
  const selectedOutlet = outlets.find(o => o.id === outletId);
  const vegMiniSoldOut = baseName === "Veg Mini" && Boolean(selectedOutlet?.soldOut);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const order = await api<OrderDto>("/orders", "POST", {
        outletId,
        brand,
        source,
        ...(appOrderNo.trim() ? { appOrderNo: appOrderNo.trim() } : {}),
        items: [{
          name: itemName.trim(),
          quantity,
          prepMinutes,
          isVeg: true,
          ...(baseName ? { baseName } : {}),
        }],
      });
      onCreated(order);
      close();
    } catch (err) { setError(msg(err)); } finally { setBusy(false); }
  }

  return <dialog ref={ref} onCancel={close} className="ops-dialog">
    <form onSubmit={submit}>
      <span className="eyebrow">ORDER DESK</span>
      <h2>Create order</h2>
      <div className="ops-form-grid">
        <label>Outlet
          <select value={outletId} onChange={e => setOutletId(e.target.value)} required>
            {outlets.map(o => <option key={o.id} value={o.id}>{o.name}{o.soldOut ? " (Veg Mini sold out)" : ""}</option>)}
          </select>
        </label>
        <label>Brand
          <select value={brand} onChange={e => setBrand(e.target.value)} required>
            {(brands.length ? brands : BRANDS).map(b => <option key={b} value={b}>{b}</option>)}
          </select>
        </label>
        <label>Source
          <select value={source} onChange={e => setSource(e.target.value as OrderSource)}>
            {SOURCES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        {(source === "ZOMATO" || source === "SWIGGY") && <label>App order number
          <input value={appOrderNo} onChange={e => setAppOrderNo(e.target.value)} placeholder="e.g. ZOM-1042" maxLength={64} required/>
        </label>}
        <label>Shared base / station
          <select value={baseName} onChange={e => setBaseName(e.target.value)}>
            <option value="Veg Mini">Veg Mini (Veg Mini Station)</option>
            <option value="">Standalone kitchen item</option>
          </select>
        </label>
        <label>Dish name
          <input value={itemName} onChange={e => setItemName(e.target.value)} maxLength={100} required/>
        </label>
        <label>Quantity
          <input type="number" min={1} max={50} value={quantity} onChange={e => setQuantity(Number(e.target.value) || 1)} required/>
        </label>
        <label>Prep time (minutes)
          <input type="number" min={1} max={120} value={prepMinutes} onChange={e => setPrepMinutes(Number(e.target.value) || 15)} required/>
        </label>
      </div>
      {vegMiniSoldOut && <p className="error" role="alert">Veg Mini is currently sold out at {selectedOutlet?.name}. Choose another outlet or base.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions">
        <button type="button" className="secondary" onClick={close}>Cancel</button>
        <button className="primary" disabled={busy || vegMiniSoldOut}>{busy ? "Creating…" : "Create order"}</button>
      </div>
    </form>
  </dialog>;
}

const KNOWN_STATIONS = [
  "Veg Mini Station",
  "Curry Station",
  "Tawa Station",
  "Fry Station",
  "Cold Station",
  "Biryani Station",
  "Wok Station",
  "Grill Station",
  "Tandoor Station",
  "Main Kitchen Station",
];

function dedupeById<T extends { id: string }>(rows: T[]): T[] {
  const map = new Map<string, T>();
  for (const row of rows) map.set(row.id, row);
  return [...map.values()];
}

export function OrdersPage({ outlets, brands, api, onOpenPage, userRole, assignedStation }: {
  outlets: OutletRef[];
  brands: string[];
  api: ApiFn;
  onOpenPage: (page: "Packing" | "Handover") => void;
  userRole?: string;
  assignedStation?: string | null;
}) {
  const stationLocked = Boolean(userRole === "STATION" && assignedStation);
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [tickets, setTickets] = useState<StationTicketDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [createdBanner, setCreatedBanner] = useState<OrderDto | null>(null);
  const [filterBrand, setFilterBrand] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterStation, setFilterStation] = useState(stationLocked && assignedStation ? assignedStation : "");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [liveState, setLiveState] = useState<"connecting" | "live" | "reconnecting">("connecting");

  const socketRef = useRef<Socket | null>(null);
  const loadSeqRef = useRef(0);
  const filtersRef = useRef({ filterBrand, filterStatus, filterStation });
  filtersRef.current = { filterBrand, filterStatus, filterStation };

  const load = useCallback(async () => {
    const seq = ++loadSeqRef.current;
    const { filterBrand: fb, filterStatus: fs, filterStation: fst } = filtersRef.current;
    setError("");
    try {
      const qs = new URLSearchParams();
      if (fb) qs.set("brand", fb);
      if (fs) qs.set("status", fs);
      const tqs = new URLSearchParams();
      if (fst) tqs.set("station", fst);
      const [o, t] = await Promise.all([
        api<OrderDto[]>("/orders" + (qs.toString() ? "?" + qs.toString() : "")),
        api<StationTicketDto[]>("/kitchen/tickets" + (tqs.toString() ? "?" + tqs.toString() : "")),
      ]);
      if (seq !== loadSeqRef.current) return;
      setOrders(dedupeById(o));
      setTickets(dedupeById(t));
    } catch (err) {
      if (seq === loadSeqRef.current) setError(msg(err));
    } finally {
      if (seq === loadSeqRef.current) setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    if (stationLocked && assignedStation) setFilterStation(assignedStation);
  }, [stationLocked, assignedStation]);

  useEffect(() => { void load(); }, [filterBrand, filterStatus, filterStation, load]);

  useEffect(() => {
    const socket = io({
      path: "/socket.io",
      withCredentials: true,
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionDelay: 500,
      reconnectionDelayMax: 5000,
    });
    socketRef.current = socket;

    const subscribeStation = () => {
      socket.emit("station:subscribe", { station: filtersRef.current.filterStation || null });
    };

    const syncFromServer = () => {
      setLiveState("live");
      subscribeStation();
      void load();
    };

    socket.on("connect", syncFromServer);
    socket.on("sync:ready", syncFromServer);
    socket.on("disconnect", () => setLiveState("reconnecting"));
    socket.on("connect_error", () => setLiveState("reconnecting"));
    socket.on("order:updated", () => { void load(); });
    socket.on("ticket:updated", () => { void load(); });
    socket.on("d32:reheat", () => { void load(); });
    socket.on("d32:decision", () => { void load(); });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [load]);

  useEffect(() => {
    if (socketRef.current?.connected) {
      socketRef.current.emit("station:subscribe", { station: filterStation || null });
    }
  }, [filterStation]);

  const stationOptions = useMemo(() => {
    const set = new Set<string>(KNOWN_STATIONS);
    for (const t of tickets) if (t.station) set.add(t.station);
    if (assignedStation) set.add(assignedStation);
    return [...set].sort();
  }, [tickets, assignedStation]);

  async function markReady(ticketId: string) {
    setBusyId(ticketId); setError("");
    try {
      await api("/kitchen/tickets/" + ticketId + "/ready", "POST");
      await load();
    } catch (err) { setError(msg(err)); } finally { setBusyId(null); }
  }

  return <div className="ops-stack">
    <div className="ops-toolbar">
      <div className="ops-filters">
        <select aria-label="Filter by station" value={filterStation} disabled={stationLocked} onChange={e => setFilterStation(e.target.value)}>
          {!stationLocked && <option value="">All stations</option>}
          {stationOptions.map(st => <option key={st} value={st}>{st}</option>)}
        </select>
        <select aria-label="Filter by brand" value={filterBrand} onChange={e => setFilterBrand(e.target.value)}>
          <option value="">All brands</option>
          {(brands.length ? brands : BRANDS).map(b => <option key={b} value={b}>{b}</option>)}
        </select>
        <select aria-label="Filter by status" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
          <option value="">All statuses</option>
          {(["IN_KITCHEN", "READY_TO_PACK", "PACKED", "HANDED_OVER"] as OrderStatus[]).map(s => <option key={s} value={s}>{statusLabel(s)}</option>)}
        </select>
        <span className={`status ${liveState === "live" ? "available" : "sold"}`} title="Real-time kitchen feed status">
          <i/>{liveState === "live" ? "Live" : liveState === "connecting" ? "Connecting…" : "Reconnecting…"}
        </span>
      </div>
      <div className="actions">
        <button className="secondary" onClick={() => void load()}>Refresh</button>
        <button className="primary" disabled={!outlets.length} onClick={() => setCreateOpen(true)}><Icon name="plus" size={18}/>New order</button>
      </div>
    </div>

    {createdBanner?.handoverCode && <div className="success-notice ops-code-banner" role="status">
      <Icon name="check" size={18}/>
      <div>
        <strong>Order {createdBanner.orderNumber} created for {createdBanner.brand.name}.</strong>
        <span> Share 4-digit handover code <code>{createdBanner.handoverCode}</code> with the rider/customer. (Shown once; bag label masks it as {createdBanner.handoverCodeMasked}.)</span>
      </div>
      <button className="text-button" onClick={() => setCreatedBanner(null)}>Dismiss</button>
    </div>}

    {error && <p className="error" role="alert">{error}</p>}

    <section className="panel print-slips-panel">
      <div className="panel-head">
        <div><h2>Shared kitchen station queue</h2><p className="muted">Shared dishes cook together at one station, sorted by promised ready time.</p></div>
        <div className="actions">
          <span className="count">{tickets.length} open</span>
          {tickets.length > 0 && <button className="secondary print-hide" onClick={() => { document.body.classList.add("printing-slips"); window.print(); setTimeout(() => document.body.classList.remove("printing-slips"), 500); }}>Print slips</button>}
        </div>
      </div>
      {tickets.length ? <div className="ops-list">{tickets.map(t => (
        <div className="ops-row" key={t.id}>
          <div className="row-name">
            <div className="ops-row-title">
              <strong>{t.station}</strong>
              <span className={"brand-pill " + brandClass(t.brandName)}>{t.brandName}</span>
              <span className="muted">{t.order?.orderNumber} · {t.order?.outlet.name}</span>
            </div>
            <span>{t.quantity}× {t.dishName} · Base: {t.baseName}</span>
          </div>
          <PromiseBadge state={t.promiseState} promisedAt={t.promisedAt} remainingMinutes={t.remainingMinutes}/>
          <button className="secondary print-hide" disabled={busyId === t.id} onClick={() => void markReady(t.id)}>
            {busyId === t.id ? "Updating…" : "Mark ready"}
          </button>
        </div>
      ))}</div> : <p className="empty">No open station tickets. Create an order to route dishes to the kitchen station.</p>}
    </section>

    <section className="panel">
      <div className="panel-head">
        <div><h2>Order workflow</h2><p className="muted">Amber when ≤ 5 minutes remain; red when late.</p></div>
        <span className="count">{orders.length} orders</span>
      </div>
      {loading ? <p className="empty">Loading orders…</p> : orders.length ? <div className="ops-list">{orders.map(o => (
        <div className="ops-row" key={o.id}>
          <span className={"brand-mini " + brandClass(o.brand.name)}><BrandMark name={o.brand.name}/></span>
          <div className="row-name">
            <div className="ops-row-title">
              <strong>{o.orderNumber}</strong>
              <span className={"brand-pill " + brandClass(o.brand.name)}>{o.brand.name}</span>
              <span className="ops-status">{statusLabel(o.status)}</span>
              {o.lateDecision === "CANCELLED" && <span className="promise-badge overdue">Cancelled</span>}
              {o.handoverLocked && o.lateDecision !== "CANCELLED" && <span className="promise-badge overdue">Handover locked</span>}
            </div>
            <span>{o.outlet.name} · {o.source}{o.appOrderNo ? " #" + o.appOrderNo : ""} · {o.items.map(i => `${i.quantity}× ${i.name}`).join(", ")} · Code {o.handoverCodeMasked}</span>
          </div>
          <PromiseBadge state={o.promiseState} promisedAt={o.promisedAt} remainingMinutes={o.remainingMinutes}/>
          {o.lateDecision !== "CANCELLED" && o.status === "READY_TO_PACK" && <button className="primary" onClick={() => onOpenPage("Packing")}>Pack</button>}
          {o.lateDecision !== "CANCELLED" && o.status === "PACKED" && <button className="primary" onClick={() => onOpenPage("Handover")}>Handover</button>}
        </div>
      ))}</div> : <p className="empty">No orders match the selected filters.</p>}
    </section>

    {createOpen && <CreateOrderDialog outlets={outlets} brands={brands} api={api} close={() => setCreateOpen(false)}
      onCreated={order => { setCreatedBanner(order); void load(); }}/>}
  </div>;
}

export function PackingPage({ api }: { api: ApiFn }) {
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [orderConfirm, setOrderConfirm] = useState<Record<string, string>>({});
  const [brandConfirm, setBrandConfirm] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);

  async function load() {
    setError("");
    try {
      const [ready, packed] = await Promise.all([
        api<OrderDto[]>("/orders?status=READY_TO_PACK"),
        api<OrderDto[]>("/orders?status=PACKED"),
      ]);
      setOrders([...ready, ...packed]);
    } catch (err) { setError(msg(err)); } finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  async function packItem(order: OrderDto, itemId: string) {
    setBusyKey(itemId); setError(""); setSuccess("");
    try {
      const updated = await api<OrderDto>("/orders/" + order.id + "/pack-item", "POST", {
        itemId,
        orderNumber: orderConfirm[order.id] || "",
        brandName: brandConfirm[order.id] || "",
      });
      setSuccess(updated.status === "PACKED"
        ? `Order ${updated.orderNumber} verified and packed with ${updated.brand.name} label.`
        : `Item verified for ${updated.orderNumber}.`);
      await load();
    } catch (err) { setError(msg(err)); } finally { setBusyKey(null); }
  }

  const readyOrders = orders.filter(o => o.status === "READY_TO_PACK" && o.lateDecision !== "CANCELLED");
  const packedOrders = orders.filter(o => o.status === "PACKED" && o.lateDecision !== "CANCELLED");

  return <div className="ops-stack">
    {error && <p className="error" role="alert">{error}</p>}
    {success && <p className="success-notice" role="status"><Icon name="check" size={18}/>{success}</p>}

    <section className="panel">
      <div className="panel-head">
        <div><h2>Ready to pack</h2><p className="muted">Verify the exact order number and brand label before packing each dish.</p></div>
        <div className="actions"><span className="count">{readyOrders.length} ready</span><button className="secondary" onClick={() => void load()}>Refresh</button></div>
      </div>
      {loading ? <p className="empty">Loading packing queue…</p> : readyOrders.length ? <div className="pack-grid">{readyOrders.map(o => (
        <article className={"pack-card " + brandClass(o.brand.name)} key={o.id}>
          <header className="pack-head">
            <BrandMark name={o.brand.name}/>
            <div className="row-name">
              <span className="eyebrow">BRAND PACKING LABEL</span>
              <h3>{o.brand.name}</h3>
              <span>{o.orderNumber} · {o.outlet.name} · {o.source}{o.appOrderNo ? " #" + o.appOrderNo : ""}</span>
            </div>
            <PromiseBadge state={o.promiseState} promisedAt={o.promisedAt} remainingMinutes={o.remainingMinutes}/>
          </header>
          <div className="pack-verify">
            <label>Confirm order number
              <input placeholder={o.orderNumber} value={orderConfirm[o.id] || ""} onChange={e => setOrderConfirm(prev => ({ ...prev, [o.id]: e.target.value }))}/>
            </label>
            <label>Confirm brand label
              <select value={brandConfirm[o.id] || ""} onChange={e => setBrandConfirm(prev => ({ ...prev, [o.id]: e.target.value }))}>
                <option value="">Select brand label</option>
                {BRANDS.map(b => <option key={b} value={b}>{b}</option>)}
              </select>
            </label>
          </div>
          <div className="ops-list">
            {o.items.map(i => (
              <div className="ops-row" key={i.id}>
                <div className="row-name">
                  <strong>{i.quantity}× {i.name}</strong>
                  <span>{i.isVeg ? "Veg" : "Non-veg"} · Station: {i.station}</span>
                </div>
                {i.packed
                  ? <span className="status available"><i/>Packed</span>
                  : <button className="primary" disabled={busyKey === i.id} onClick={() => void packItem(o, i.id)}>
                    {busyKey === i.id ? "Checking…" : "Verify & pack"}
                  </button>}
              </div>
            ))}
          </div>
        </article>
      ))}</div> : <p className="empty">No orders waiting for packing. Mark station tickets ready in Orders first.</p>}
    </section>

    <section className="panel">
      <div className="panel-head">
        <div><h2>Bag labels ready for rider handover</h2><p className="muted">Brand-specific labels with masked handover code and packed timestamp.</p></div>
        <button className="secondary print-hide" onClick={() => window.print()}>Print labels</button>
      </div>
      {packedOrders.length ? <div className="label-grid">{packedOrders.map(o => (
        <article className={"bag-label " + brandClass(o.brand.name)} key={o.id}>
          <div className="bag-label-top">
            <div><span className="eyebrow">{o.label.source}{o.label.appOrderNo ? " #" + o.label.appOrderNo : ""}</span><h3>{o.label.brand}</h3></div>
            <BrandMark name={o.label.brand}/>
          </div>
          <p className="bag-code"><strong>{o.label.orderNumber}</strong> · Code <code>{o.label.maskedCode}</code></p>
          <ul>{o.label.items.map((i, idx) => <li key={idx}>{i.quantity}× {i.name} ({i.isVeg ? "VEG" : "NON-VEG"})</li>)}</ul>
          <p className="field-hint">{o.label.outletName} · Packed {o.label.packedAt ? formatTime(o.label.packedAt) : "—"} by {o.label.packedBy || "Operator"}</p>
        </article>
      ))}</div> : <p className="empty">No packed bags waiting for handover.</p>}
    </section>
  </div>;
}

export function HandoverPage({ api }: { api: ApiFn }) {
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    setError("");
    try {
      const [packed, done] = await Promise.all([
        api<OrderDto[]>("/orders?status=PACKED"),
        api<OrderDto[]>("/orders?status=HANDED_OVER"),
      ]);
      setOrders([...packed, ...done.slice(0, 12)]);
    } catch (err) { setError(msg(err)); } finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  async function verify(order: OrderDto, e: FormEvent) {
    e.preventDefault();
    setBusyId(order.id); setError(""); setSuccess("");
    try {
      const updated = await api<OrderDto>("/orders/" + order.id + "/handover", "POST", { code: (codes[order.id] || "").trim() });
      setSuccess(`Handover verified for ${updated.orderNumber} (${updated.brand.name}). Ready-to-handover: ${updated.readyToHandoverSec ?? 0}s.`);
      setCodes(prev => { const next = { ...prev }; delete next[order.id]; return next; });
      await load();
    } catch (err) { setError(msg(err)); await load(); } finally { setBusyId(null); }
  }

  const packed = orders.filter(o => o.status === "PACKED" && o.lateDecision !== "CANCELLED");
  const done = orders.filter(o => o.status === "HANDED_OVER");

  return <div className="ops-stack">
    {error && <p className="error" role="alert">{error}</p>}
    {success && <p className="success-notice" role="status"><Icon name="check" size={18}/>{success}</p>}

    <section className="panel">
      <div className="panel-head">
        <div><h2>Rider handover verification</h2><p className="muted">Release each bag only after verifying the 4-digit handover code. Locks after 3 failed attempts.</p></div>
        <div className="actions"><span className="count">{packed.length} waiting</span><button className="secondary" onClick={() => void load()}>Refresh</button></div>
      </div>
      {loading ? <p className="empty">Loading handover queue…</p> : packed.length ? <div className="ops-list">{packed.map(o => (
        <div className="ops-row handover-row" key={o.id}>
          <span className={"brand-mini " + brandClass(o.brand.name)}><BrandMark name={o.brand.name}/></span>
          <div className="row-name">
            <div className="ops-row-title">
              <strong>{o.orderNumber}</strong>
              <span className={"brand-pill " + brandClass(o.brand.name)}>{o.brand.name}</span>
              {o.handoverLocked && <span className="promise-badge overdue">Locked · Shift Lead review</span>}
            </div>
            <span>{o.outlet.name} · {o.source}{o.appOrderNo ? " #" + o.appOrderNo : ""} · Label code {o.handoverCodeMasked} · Failed attempts: {o.handoverAttempts}/3</span>
          </div>
          {o.handoverLocked
            ? <span className="error ops-lock-note">Locked after 3 failed attempts. Shift Lead decision required (D-32).</span>
            : <form className="handover-form" onSubmit={e => void verify(o, e)}>
              <input inputMode="numeric" pattern="[0-9]{4}" maxLength={4} placeholder="4-digit code" aria-label={"Handover code for " + o.orderNumber}
                value={codes[o.id] || ""} onChange={e => setCodes(prev => ({ ...prev, [o.id]: e.target.value }))} required/>
              <button className="primary" disabled={busyId === o.id}>{busyId === o.id ? "Verifying…" : "Verify & release"}</button>
            </form>}
        </div>
      ))}</div> : <p className="empty">No packed orders waiting for rider handover.</p>}
    </section>

    <section className="panel">
      <div className="panel-head">
        <div><h2>Recent handovers</h2><p className="muted">Includes recorded ready-to-handover time.</p></div>
        <span className="count">{done.length} completed</span>
      </div>
      {done.length ? <div className="ops-list">{done.map(o => (
        <div className="ops-row" key={o.id}>
          <span className={"brand-mini " + brandClass(o.brand.name)}><BrandMark name={o.brand.name}/></span>
          <div className="row-name">
            <div className="ops-row-title">
              <strong>{o.orderNumber}</strong>
              <span className={"brand-pill " + brandClass(o.brand.name)}>{o.brand.name}</span>
              <span className="status available"><i/>Handed over</span>
            </div>
            <span>{o.outlet.name} · Handed over {o.handedOverAt ? formatTime(o.handedOverAt) : "—"} · Ready-to-handover: {o.readyToHandoverSec ?? 0}s</span>
          </div>
        </div>
      ))}</div> : <p className="empty">No completed handovers yet.</p>}
    </section>
  </div>;
}
