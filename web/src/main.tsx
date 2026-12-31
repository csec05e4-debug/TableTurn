import React, { FormEvent, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrandMark, Icon } from "./illustrations";
import { HandoverPage, OrdersPage, PackingPage } from "./operations";
import { GuestMenuPage, ImportsPage, ReportsPage, StationsPage, SwitchOffPage } from "./release1";
import "./style.css";

type Role = "OPERATOR" | "ADMIN" | "HEAD_CHEF" | "SHIFT_LEAD" | "ORDER_DESK" | "STATION" | "PACKER" | "VIEWER";
type User = { name: string | null; email: string; role: Role; companyId?: string | null; outletId?: string | null; assignedStation?: string | null };
type Account = User & { id: string };
type Company = { id: string; name: string };
type Outlet = { id: string; name: string; company: Company; soldOut: boolean };
type SharedBase = { id: string; name: string; items: string[]; brands: string[] };
type Page = "Dashboard" | "Orders" | "Packing" | "Handover" | "Companies" | "Outlets" | "Brands" | "Shared base" | "Stations" | "Switch-off" | "Imports" | "Reports" | "Accounts";
const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Administrator",
  HEAD_CHEF: "Head Chef",
  SHIFT_LEAD: "Shift Lead",
  ORDER_DESK: "Order Desk",
  STATION: "Station Staff",
  PACKER: "Packer",
  VIEWER: "Viewer",
  OPERATOR: "Operator",
};
const ALL_ROLES = Object.keys(ROLE_LABELS) as Role[];
const roleLabel = (role: Role) => ROLE_LABELS[role] || "Operator";

class ApiError extends Error {
  status: number;
  code?: string;
  challengeId?: string;
  retryAfter?: number;
  constructor(message: string, status: number, data?: { code?: string; challengeId?: string; retryAfter?: number }) {
    super(message);
    this.status = status;
    this.code = data?.code;
    this.challengeId = data?.challengeId;
    this.retryAfter = data?.retryAfter;
  }
}

async function request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch("/api/v1" + path, {
    method, credentials: "same-origin",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json();
  if (response.status === 401 && !["/login", "/auth/login"].includes(path)) {
    window.dispatchEvent(new Event("tableturn:session-expired"));
  }
  if (!response.ok) throw new ApiError(data.error || "Request failed.", response.status, data);
  return data as T;
}
const message = (error: unknown) => error instanceof Error ? error.message : "Something went wrong.";

function Wordmark() {
  return <div className="wordmark"><img className="tableturn-mark tableturn-mark-lg" src="/tableturn.svg" alt="TableTurn logo" /><span>TableTurn</span></div>;
}

function Auth({ onLogin, register }: { onLogin: (user: User) => void; register: boolean }) {
  const [error, setError] = useState("");
  const [accountExists, setAccountExists] = useState(false);
  const [busy, setBusy] = useState(false);
  const submittingRef = useRef(false);
  const [step, setStep] = useState<"form" | "verify" | "reset" | "done">("form");
  const [forgot] = useState(window.location.pathname === "/forgot-password");
  const [challengeId, setChallengeId] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [notice, setNotice] = useState("");
  async function resend() {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setBusy(true); setError(""); setNotice(""); setAccountExists(false);
    try {
      await request("/resend-otp", "POST", { challengeId });
      setNotice("A new code has been requested.");
    } catch (err) { setError(message(err)); } finally { submittingRef.current = false; setBusy(false); }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;
    submittingRef.current = true;
    const form = new FormData(event.currentTarget);
    setError(""); setNotice(""); setAccountExists(false); setBusy(true);
    try {
      if (step === "verify") {
        const result = await request<{ user?: User; resetToken?: string }>("/verify-otp", "POST", { challengeId, code: form.get("code") });
        if (result.resetToken) { setResetToken(result.resetToken); setStep("reset"); return; }
        if (!result.user) throw new Error("Verification could not be completed.");
        window.history.replaceState(null, "", "/"); onLogin(result.user); return;
      }
      if ((register && step === "form" || step === "reset") && form.get("password") !== form.get("confirmPassword")) throw new Error("Passwords do not match.");
      if (step === "reset") {
        await request("/reset-password", "POST", { resetToken, password: form.get("password"), confirmPassword: form.get("confirmPassword") });
        setResetToken(""); setStep("done"); return;
      }
      if (register || forgot) {
        const result = await request<{ challengeId: string }>(register ? "/register" : "/forgot-password", "POST", {
          ...(register ? { name: form.get("name"), password: form.get("password") } : {}), email: form.get("email"),
        });
        setChallengeId(result.challengeId); setStep("verify"); return;
      }
      const result = await request<{ user: User }>("/auth/login", "POST", { email: form.get("email"), password: form.get("password") });
      window.history.replaceState(null, "", "/");
      onLogin(result.user);
    } catch (err) {
      if (err instanceof ApiError && err.code === "ACCOUNT_EXISTS") {
        setAccountExists(true);
        setError("An account already exists. Please log in.");
      } else if (err instanceof ApiError && err.code === "VERIFICATION_PENDING" && err.challengeId) {
        setChallengeId(err.challengeId);
        setStep("verify");
        setNotice(err.retryAfter
          ? `A verification code was recently sent. Enter it below, or wait ${err.retryAfter}s to resend.`
          : "This email is awaiting verification. Enter the code sent to your email or click Resend code.");
      } else {
        setError(message(err));
      }
    } finally { submittingRef.current = false; setBusy(false); }
  }
  return <main className="auth-layout">
    <section className="auth-visual">
      <Wordmark/>
      <div className="auth-art"><img src="/images/thali-editorial.jpg" alt="An editorial photograph of an Indian thali"/><span className="photo-credit">Editorial photography · Zoshua Colah</span></div>
      <div className="auth-story"><span className="kicker">BOWLFUL KITCHENS PVT. LTD.</span><h1>Kitchen operations,<br/>beautifully aligned.</h1>
        <p>One workspace for your outlets, shared bases and brand availability.</p></div>
      <div className="auth-brands">{["Bowlful", "WrapStreet", "Desi Dabba"].map(name => <span key={name}><BrandMark name={name}/>{name}</span>)}</div>
    </section>
    <section className="auth-panel"><form className="auth-form" onSubmit={submit}>
      <span className="eyebrow">OPERATIONS CONSOLE</span>
      <h2>{step === "verify" ? "Verify your email" : step === "reset" ? "Set a new password" : step === "done" ? "Password updated" : forgot ? "Forgot password" : register ? "Create your account" : "Welcome back"}</h2>
      <p className="muted">{step === "verify" ? (forgot ? "If the account exists, a code will be sent to its email. Codes expire after 10 minutes." : "Enter the six-digit code sent to your email. Codes expire after 10 minutes.") : step === "reset" ? "Choose a new password for your workspace." : step === "done" ? "You can now sign in with your new password." : forgot ? "Enter your registered email to request a reset code." : register ? "Verify your email to enter the kitchen workspace." : "Sign in to your TableTurn workspace."}</p>
      {step === "form" && register && <label>Full name<input name="name" autoComplete="name" maxLength={100} required placeholder="Your name"/></label>}
      {step === "form" && <label>Email address<input name="email" type="email" autoComplete="username" maxLength={254} required placeholder="you@company.com"/></label>}
      {(step === "form" && !forgot || step === "reset") && <label>Password<input name="password" type="password" autoComplete={register || step === "reset" ? "new-password" : "current-password"} minLength={register || step === "reset" ? 12 : undefined} maxLength={1024} required/></label>}
      {(step === "form" && register || step === "reset") && <><p className="field-hint">Use at least 12 characters.</p><label>Confirm password<input name="confirmPassword" type="password" autoComplete="new-password" maxLength={1024} required/></label></>}
      {step === "verify" && <label>Verification code<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required/></label>}
      {error && <p className="error" role="alert">{error}{accountExists && <> <a href="/login">Log in</a></>}</p>}
      {notice && <p className="field-hint" role="status">{notice}</p>}
      {step !== "done" && <button className="primary auth-submit" disabled={busy}>{busy ? "Please wait…" : step === "verify" ? "Verify code" : step === "reset" ? "Update password" : forgot ? "Send reset code" : register ? "Create account" : "Sign in"}<Icon name="arrow" size={18}/></button>}
      {step === "verify" && <p className="auth-link"><button type="button" className="text-button" disabled={busy} onClick={() => void resend()}>Resend code</button></p>}
      {step === "form" && !register && !forgot && <p className="auth-link"><a href="/forgot-password">Forgot password?</a></p>}
      <p className="auth-link">{step !== "form" || forgot ? <a href="/login">Back to sign in</a> : <>{register ? "Already have an account? " : "New to TableTurn? "}<a href={register ? "/login" : "/register"}>{register ? "Sign in" : "Register"}</a></>}</p>
    </form></section>
  </main>;
}

function CreateDialog({ kind, companies, close, saved }: { kind: "Company" | "Outlet"; companies: Company[]; close: () => void; saved: () => Promise<void> }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { ref.current?.showModal(); }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true); setError("");
    try {
      await request(kind === "Company" ? "/companies" : "/outlets", "POST", {
        name: form.get("name"), ...(kind === "Outlet" ? { companyId: form.get("companyId") } : {}),
      });
      close();
      await saved();
    } catch (err) { setError(message(err)); } finally { setBusy(false); }
  }
  return <dialog ref={ref} onCancel={close}><form onSubmit={submit}><span className="eyebrow">KITCHEN NETWORK</span><h2>Add {kind.toLowerCase()}</h2>
    <label>{kind} name<input name="name" minLength={2} maxLength={100} required autoFocus/></label>
    {kind === "Outlet" && <label>Company<select name="companyId" required defaultValue=""><option value="" disabled>Select a company</option>{companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
    {error && <p className="error" role="alert">{error}</p>}
    <div className="actions"><button type="button" className="secondary" onClick={close}>Cancel</button><button className="primary" disabled={busy}>{busy ? "Saving…" : "Save"}</button></div>
  </form></dialog>;
}

function Availability({ outlet, onToggle, busy }: { outlet: Outlet; onToggle: () => void; busy: boolean }) {
  return <div className="availability-control"><span className={"status " + (outlet.soldOut ? "sold" : "available")}><i/>{outlet.soldOut ? "Sold out" : "Available"}</span>
    <button role="switch" aria-checked={outlet.soldOut} aria-label={"Sold out for " + outlet.name} className={"switch " + (outlet.soldOut ? "on" : "")} disabled={busy} onClick={onToggle}><span/></button></div>;
}

type DirectoryDetail = { name: string; createdAt: string; outlets?: { id: string; name: string }[]; company?: Company; soldOut?: boolean };
function DetailDialog({ kind, id, close }: { kind: "companies" | "outlets"; id: string; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [detail, setDetail] = useState<DirectoryDetail | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    ref.current?.showModal();
    request<DirectoryDetail>("/" + kind + "/" + encodeURIComponent(id)).then(d => { if (active) setDetail(d); })
      .catch(e => { if (active) setError(message(e)); });
    return () => { active = false; };
  }, [kind, id]);
  return <dialog ref={ref} onCancel={close}><div className="detail-body">
    <span className="eyebrow">{kind === "companies" ? "COMPANY DETAILS" : "OUTLET DETAILS"}</span>
    {error ? <p className="error" role="alert">{error}</p> : !detail ? <p className="muted">Loading details…</p> : <>
      <h2>{detail.name}</h2><p className="muted">Created {new Date(detail.createdAt).toLocaleDateString()}</p>
      {detail.company && <p>Company · {detail.company.name}</p>}
      {typeof detail.soldOut === "boolean" && <p>Veg Mini · {detail.soldOut ? "Sold out" : "Available"}</p>}
      {detail.outlets && <><h3>Linked outlets</h3>{detail.outlets.length ? <ul>{detail.outlets.map(o => <li key={o.id}>{o.name}</li>)}</ul> : <p className="muted">No linked outlets.</p>}</>}
    </>}
    <div className="actions"><button className="secondary" onClick={close}>Close</button></div>
  </div></dialog>;
}

function BrandCards({ brands, onSelect }: { brands: string[]; onSelect?: (name: string) => void }) {
  return <div className="brand-grid">{brands.map(name => {
    const content = <><BrandMark name={name}/><div><strong>{name}</strong><span>Linked to Veg Mini</span></div><Icon name={onSelect ? "arrow" : "check"} size={16}/></>;
    return onSelect
      ? <button className={"brand-card " + brandClass(name)} key={name} onClick={() => onSelect(name)}>{content}</button>
      : <div className={"brand-card " + brandClass(name)} key={name}>{content}</div>;
  })}</div>;
}

function brandClass(name: string) {
  return name === "Bowlful" ? "identity-bowlful" : name === "WrapStreet" ? "identity-wrapstreet" : "identity-desidabba";
}

function Workspace({ user, onLogout }: { user: User; onLogout: () => Promise<void> }) {
  const [page, setPage] = useState<Page>("Dashboard");
  const [companies, setCompanies] = useState<Company[]>([]);
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [base, setBase] = useState<SharedBase | null>(null);
  const [selectedBrand, setSelectedBrand] = useState<string | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState<"Company" | "Outlet" | null>(null);
  const [detail, setDetail] = useState<{ kind: "companies" | "outlets"; id: string } | null>(null);
  const [pending, setPending] = useState<string[]>([]);
  const [roleEdits, setRoleEdits] = useState<Record<string, Role>>({});
  const [refreshingAccounts, setRefreshingAccounts] = useState(false);
  const [orderWorkflowsEnabled, setOrderWorkflowsEnabled] = useState(false);
  async function refreshAccounts() {
    setRefreshingAccounts(true); setError("");
    try { setAccounts(await request<Account[]>("/users")); }
    catch (err) { setError(message(err)); } finally { setRefreshingAccounts(false); }
  }
  async function refresh() {
    try {
      const [c, o, b, a, h] = await Promise.all([
        request<Company[]>("/companies"), request<Outlet[]>("/outlets"), request<SharedBase>("/veg-mini"),
        user.role === "ADMIN" ? request<Account[]>("/users") : Promise.resolve([]),
        request<{ orderWorkflowsEnabled?: boolean }>("/health").catch(() => ({ orderWorkflowsEnabled: false })),
      ]);
      setCompanies(c); setOutlets(o); setBase(b); setAccounts(a);
      setOrderWorkflowsEnabled(Boolean(h?.orderWorkflowsEnabled));
    } catch (err) { setError(message(err)); } finally { setLoading(false); }
  }
  useEffect(() => { void refresh(); }, []);
  async function toggle(outlet: Outlet) {
    setPending(p => [...p, outlet.id]); setError("");
    try {
      const result = await request<{ soldOut: boolean }>("/outlets/" + outlet.id + "/veg-mini", "PUT", { soldOut: !outlet.soldOut });
      setOutlets(items => items.map(item => item.id === outlet.id ? { ...item, soldOut: result.soldOut } : item));
    } catch (err) { setError(message(err)); } finally { setPending(p => p.filter(id => id !== outlet.id)); }
  }
  async function saveRole(account: Account) {
    setPending(p => [...p, account.id]); setError("");
    try {
      const role = roleEdits[account.id];
      await request("/users/" + account.id + "/role", "PATCH", { role });
      setAccounts(items => items.map(a => a.id === account.id ? { ...a, role } : a));
      setRoleEdits(edits => { const next = { ...edits }; delete next[account.id]; return next; });
    } catch (err) { setError(message(err)); } finally { setPending(p => p.filter(id => id !== account.id)); }
  }
  async function logout() {
    try { await onLogout(); } catch (err) { setError(message(err)); }
  }
  // Orders, Packing and Handover navigation is shown only when the backend
  // explicitly enables those workflows via ENABLE_ORDER_WORKFLOWS=true.
  // Existing API authorization, RBAC and 404 safety gates remain intact.
  const nav: { label: Page; icon: string }[] = [
    { label: "Dashboard", icon: "overview" },
    ...(orderWorkflowsEnabled ? [
      { label: "Orders" as Page, icon: "plus" },
      { label: "Packing" as Page, icon: "check" },
      { label: "Handover" as Page, icon: "shield" },
    ] : []),
    { label: "Companies", icon: "company" },
    { label: "Outlets", icon: "outlet" }, { label: "Brands", icon: "mark" }, { label: "Shared base", icon: "base" },
    { label: "Stations", icon: "base" },
    { label: "Switch-off", icon: "shield" },
    { label: "Reports", icon: "overview" },
    ...(["ADMIN", "HEAD_CHEF"].includes(user.role) ? [{ label: "Imports" as Page, icon: "plus" }] : []),
    ...(user.role === "ADMIN" ? [{ label: "Accounts" as Page, icon: "users" }] : []),
  ];
  function go(next: Page) { setPage(next); setError(""); }
  function viewBrand(name: string) { setSelectedBrand(name); go("Brands"); }
  const available = outlets.filter(o => !o.soldOut).length;
  const outletRows = (items: Outlet[]) => <div className="outlet-list">{items.map(o =>
    <div className="outlet-row" key={o.id}><span className="row-icon"><Icon name="pin"/></span>
      <div className="row-name"><button className="directory-link" onClick={() => setDetail({ kind: "outlets", id: o.id })}>{o.name}</button><span>{o.company.name}</span></div>
      <Availability outlet={o} busy={pending.includes(o.id)} onToggle={() => void toggle(o)}/>
    </div>)}</div>;
  return <div className="app-shell">
    <aside className="sidebar"><Wordmark/><div className="client-caption">Bowlful Kitchens Pvt. Ltd.</div>
      <div className="nav-caption">WORKSPACE</div><nav aria-label="Workspace">{nav.map(item =>
        <button key={item.label} className={"nav-item " + (page === item.label ? "active" : "")} aria-current={page === item.label ? "page" : undefined} onClick={() => go(item.label)}>
          <Icon name={item.icon}/>{item.label}</button>)}</nav>
      <div className="account"><span className="avatar">{user.email[0].toUpperCase()}</span><div className="account-text"><strong>{roleLabel(user.role)}</strong><span>{user.email}</span></div>
        <button className="icon-button" onClick={() => void logout()} aria-label="Sign out" title="Sign out"><Icon name="exit"/></button></div>
    </aside>
    <main className="main"><header className="topbar"><span>Workspace <span className="divider">/</span> <strong>{page}</strong></span><span className="role-pill"><Icon name="shield" size={15}/>{roleLabel(user.role)}</span></header>
      <div className="content">
        <div className="page-heading"><div><span className="eyebrow">KITCHEN NETWORK</span><h1>{page === "Accounts" ? "Workspace accounts" : page}</h1>
          <p className="muted">{page === "Dashboard" ? "Your kitchen network at a glance." : page === "Orders" ? "Create orders, route shared dishes to one station, and track promised ready times." : page === "Packing" ? "Verify exact order and brand labels before sealing each bag." : page === "Handover" ? "Release bags to riders only after verifying the 4-digit handover code." : page === "Companies" ? "View and create companies in your kitchen network." : page === "Outlets" ? "Manage Veg Mini availability independently at each outlet." : page === "Brands" ? "Explore the brands connected to your shared base." : page === "Accounts" ? "Manage administrator and operator roles." : "One base connected to three brands."}</p></div>
          {(page === "Companies" || page === "Outlets") && <button className="primary" disabled={loading || (page === "Outlets" && !companies.length)} onClick={() => setDialog(page === "Companies" ? "Company" : "Outlet")}><Icon name="plus" size={18}/>Add {page === "Companies" ? "company" : "outlet"}</button>}
        </div>
        {error && <p className="error" role="alert">{error} <button className="text-button" onClick={() => void refresh()}>Refresh</button></p>}
        {loading ? <p className="muted">Loading workspace…</p> : <>
          {page === "Dashboard" && <>
            <section className="feature"><div><span className="feature-label">SHARED BASE</span><h2>One base. Three brands.</h2>
              <p>Veg Mini connects Bowlful, WrapStreet and Desi Dabba across your kitchen network.</p>
              <button className="feature-link" onClick={() => go("Shared base")}>Explore shared base <Icon name="arrow" size={17}/></button></div>
              <figure className="feature-photo"><img src="/images/paneer-editorial.jpg" alt="Editorial photograph of paneer curry with rice"/><figcaption>Editorial kitchen photography</figcaption></figure></section>
            <div className="metrics">
              {[{ label: "Companies", value: companies.length, icon: "company", page: "Companies" as Page },
                { label: "Outlets", value: outlets.length, icon: "outlet", page: "Outlets" as Page },
                { label: "Available outlets", value: available, icon: "check", page: "Outlets" as Page }].map(m =>
                <button className="metric" key={m.label} onClick={() => go(m.page)}><span className="metric-icon"><Icon name={m.icon}/></span><span className="metric-value">{m.value}</span><span className="metric-label">{m.label}</span><Icon name="arrow" size={17}/></button>)}
            </div>
            <div className="dashboard-grid"><section className="panel"><div className="panel-head"><div><h2>Outlet availability</h2><p className="muted">Veg Mini status by outlet</p></div><button className="text-button" onClick={() => go("Outlets")}>View outlets <Icon name="arrow" size={16}/></button></div>
              {outlets.length ? outletRows(outlets) : <p className="empty">No outlets yet. Add one from Outlets.</p>}</section>
              <section className="panel network-panel"><div className="panel-head"><div><h2>Brand network</h2><p className="muted">Linked to the shared base</p></div></div>
                <div className="network-list">{base?.brands.map(name => <button key={name} className={"network-brand " + brandClass(name)} onClick={() => viewBrand(name)}><BrandMark name={name}/><strong>{name}</strong><Icon name="arrow" size={16}/></button>)}</div>
              </section></div>
          </>}
          {page === "Orders" && <OrdersPage outlets={outlets} brands={base?.brands || []} api={request} onOpenPage={go} userRole={user.role} assignedStation={user.assignedStation ?? null}/>}
          {page === "Packing" && <PackingPage api={request}/>}
          {page === "Handover" && <HandoverPage api={request}/>}
          {page === "Stations" && <StationsPage outlets={outlets} api={request}/>}
          {page === "Switch-off" && <SwitchOffPage outlets={outlets} brands={base?.brands || []} api={request}/>}
          {page === "Imports" && <ImportsPage api={request}/>}
          {page === "Reports" && <ReportsPage outlets={outlets} api={request} userRole={user.role}/>}
          {page === "Outlets" && <section className="panel"><div className="panel-head"><div><h2>Outlet directory</h2><p className="muted">Changes apply only to the selected outlet.</p></div><span className="count">{outlets.length} outlets</span></div>
            {outlets.length ? outletRows(outlets) : <p className="empty">{companies.length ? "Add an outlet to get started." : "Create a company before adding an outlet."}</p>}</section>}
          {page === "Companies" && <section className="panel"><div className="panel-head"><h2>Company directory</h2><span className="count">{companies.length} companies</span></div>
            {companies.length ? companies.map(c => <div className="outlet-row" key={c.id}><span className="row-icon"><Icon name="company"/></span><div className="row-name"><button className="directory-link" onClick={() => setDetail({ kind: "companies", id: c.id })}>{c.name}</button><span>{outlets.filter(o => o.company.id === c.id).length} linked outlets</span></div></div>) : <p className="empty">No companies yet. Add a company to begin.</p>}</section>}
          {page === "Shared base" && <section className="panel base-panel"><div className="panel-head"><div><h2>{base?.name || "Veg Mini"}</h2><p className="muted">Shared base · One record across all linked brands</p></div><span className="row-icon"><Icon name="base"/></span></div>
            {base ? <><BrandCards brands={base.brands}/><p className="field-hint">Includes: {base.items.join(" · ")}</p><p className="field-hint">Brand marks are original illustrative treatments created for TableTurn.</p></> : <p className="empty">Shared base unavailable.</p>}</section>}
          {page === "Brands" && <div className="brand-view">
            {selectedBrand && base?.brands.includes(selectedBrand) && <section className={"brand-detail " + brandClass(selectedBrand)}>
              <BrandMark name={selectedBrand}/><div><span className="eyebrow">BRAND PROFILE</span><h2>{selectedBrand}</h2><p>Shared preparation · {base.name}</p></div>
              <button className="secondary" onClick={() => go("Shared base")}>View shared base <Icon name="arrow" size={16}/></button>
            </section>}
            <section className="panel base-panel"><div className="panel-head"><div><h2>Brand directory</h2><p className="muted">Existing brands linked to {base?.name || "Veg Mini"}.</p></div><span className="count">{base?.brands.length || 0} brands</span></div>
              {base && <><BrandCards brands={base.brands} onSelect={viewBrand}/><p className="field-hint">Original text and icon treatments. Official client assets are awaiting confirmation.</p></>}</section>
          </div>}
          {page === "Accounts" && <section className="panel"><div className="panel-head"><div><h2>Workspace accounts</h2><p className="muted">Manage workspace roles.</p></div>
            <button className="secondary" disabled={refreshingAccounts} onClick={() => void refreshAccounts()}>{refreshingAccounts ? "Refreshing..." : "Refresh"}</button></div>
            {accounts.map(a => <div className="outlet-row access-row" key={a.id}><span className="row-icon"><Icon name="users"/></span><div className="row-name"><strong>{a.name || a.email}</strong><span>{a.name ? a.email + " - " : ""}{roleLabel(a.role)}</span></div>
              {a.email !== user.email && <div className="actions"><select aria-label={"Role for " + a.email} value={roleEdits[a.id] ?? a.role} onChange={e => setRoleEdits(old => ({ ...old, [a.id]: e.target.value as Role }))}>
                {ALL_ROLES.map(r => <option value={r} key={r}>{roleLabel(r)}</option>)}</select>
                <button className="secondary" disabled={!roleEdits[a.id] || roleEdits[a.id] === a.role || pending.includes(a.id)} onClick={() => void saveRole(a)}>Save</button></div>}</div>)}</section>}
        </>}
      </div>
    </main>
    {dialog && <CreateDialog kind={dialog} companies={companies} close={() => setDialog(null)} saved={refresh}/>}
    {detail && <DetailDialog {...detail} close={() => setDetail(null)}/>}
  </div>;
}

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [sessionError, setSessionError] = useState("");
  async function refreshSession() {
    setChecking(true); setSessionError("");
    try {
      const result = await request<{ user: User | null }>("/auth/status");
      setUser(result.user);
    } catch {
      setSessionError("TableTurn could not connect. Check your connection and try again.");
    } finally { setChecking(false); }
  }
  useEffect(() => { void refreshSession(); }, []);
  useEffect(() => {
    const expired = () => { window.history.replaceState(null, "", "/login"); setUser(null); };
    window.addEventListener("tableturn:session-expired", expired);
    return () => window.removeEventListener("tableturn:session-expired", expired);
  }, []);
  async function logout() {
    await request("/logout", "POST");
    window.history.replaceState(null, "", "/login"); setUser(null);
  }
  const menuMatch = window.location.pathname.match(/^\/menu\/([^/]+)$/);
  if (menuMatch) return <GuestMenuPage outletId={decodeURIComponent(menuMatch[1])}/>;
  if (checking) return <div className="loading">Opening TableTurn…</div>;
  if (sessionError) return <main className="loading"><p role="alert">{sessionError}</p><button className="secondary" onClick={() => void refreshSession()}>Try again</button></main>;
  if (!user) return <Auth onLogin={setUser} register={window.location.pathname === "/register"}/>;
  return <Workspace user={user} onLogout={logout}/>;
}

createRoot(document.getElementById("root")!).render(<App/>);
