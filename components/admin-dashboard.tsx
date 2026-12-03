"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { Download, LogOut, RefreshCw, Search, Settings2, ShieldCheck, TicketCheck, UsersRound } from "lucide-react";

type DashboardData = {
  stats: { ticketCount: number; presale: number; entry: number; used: number; paidOrders: number; pendingOrders: number; revenue: number };
  categorySales: { name: string; count: number }[];
  pendingOrders: {
    id: string;
    reference: string;
    totalAmount: number;
    createdAt: string;
    buyer: { firstName: string; lastName: string; phone: string };
    recipients: { firstName: string; lastName: string; phone: string; price: number; category: string }[];
  }[];
  types: { id: string; name: string; price: number; active: boolean; capacity: number | null }[];
  settings: { title: string; description: string; location: string; eventDate: string; contactPhone: string; maxTickets: number | null } | null;
  tickets: { id: string; number: string; firstName: string; lastName: string; phone: string; category: string; price: number; status: string; paymentStatus: string; createdAt: string; orderId: string; orderReference: string }[];
};
type Staff = { id: string; name: string; email: string; role: string };
const money = (value: number) => new Intl.NumberFormat("fr-FR").format(value);
const emptySettings = { title: "Noël des jeunes", description: "", location: "Paroisse Saint Joseph Ouvrier de Sibassor", eventDate: "2026-12-26T20:00:00.000Z", contactPhone: "", maxTickets: null as number | null };

export default function AdminDashboard({ role }: { role: string }) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [typeId, setTypeId] = useState("");
  const [settings, setSettings] = useState(emptySettings);
  const [saving, setSaving] = useState(false);
  const [confirmingOrderId, setConfirmingOrderId] = useState<string | null>(null);
  const [linkingTicketId, setLinkingTicketId] = useState<string | null>(null);
  const [ticketImageLinks, setTicketImageLinks] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");
  const [staff, setStaff] = useState<Staff[]>([]);
  const [newStaff, setNewStaff] = useState({ name: "", email: "", password: "", role: "CHECK_IN" });

  const load = useCallback(async () => {
    setError("");
    try {
      const params = new URLSearchParams();
      if (query) params.set("q", query);
      if (status) params.set("status", status);
      if (typeId) params.set("type", typeId);
      const response = await fetch(`/api/admin/dashboard?${params}`, { cache: "no-store" });
      const result = await response.json() as DashboardData & { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Chargement impossible.");
      setData(result);
      if (result.settings) setSettings({ ...result.settings, eventDate: new Date(result.settings.eventDate).toISOString(), maxTickets: result.settings.maxTickets });
      else setSettings(emptySettings);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Chargement impossible.");
    }
  }, [query, status, typeId]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (role !== "ADMIN") return;
    fetch("/api/admin/team").then((response) => response.ok ? response.json() : null).then((result: { admins: Staff[] } | null) => { if (result) setStaff(result.admins); }).catch(() => undefined);
  }, [role]);

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data) return;
    setSaving(true); setNotice(""); setError("");
    try {
      const payload = {
        ticketTypes: data.types.map(({ id, name, price, active }) => ({ id, name, price, active })),
        event: { ...settings, maxTickets: settings.maxTickets === null || Number.isNaN(settings.maxTickets) ? null : Number(settings.maxTickets), eventDate: new Date(settings.eventDate).toISOString() },
      };
      const response = await fetch("/api/admin/settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Enregistrement impossible.");
      setNotice("Les paramètres ont été enregistrés.");
      await load();
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Enregistrement impossible.");
    } finally { setSaving(false); }
  }

  async function createStaff(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setNotice(""); setError("");
    const response = await fetch("/api/admin/team", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(newStaff) });
    const result = await response.json() as { error?: string; admin?: Staff };
    if (!response.ok || !result.admin) { setError(result.error ?? "Création impossible."); return; }
    setStaff((current) => [...current, result.admin!]);
    setNewStaff({ name: "", email: "", password: "", role: "CHECK_IN" });
    setNotice("Le compte organisateur a été créé.");
  }

  async function confirmPayment(orderId: string) {
    if (!window.confirm("Confirmez-vous avoir vérifié le paiement avant d’émettre les billets ?")) return;
    setConfirmingOrderId(orderId); setNotice(""); setError("");
    try {
      const response = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/confirm`, { method: "POST" });
      const result = await response.json() as { error?: string; alreadyConfirmed?: boolean };
      if (!response.ok) throw new Error(result.error ?? "Validation impossible.");
      setNotice(result.alreadyConfirmed ? "Cette commande était déjà validée." : "Paiement validé et billet(s) émis.");
      await load();
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Validation impossible.");
    } finally {
      setConfirmingOrderId(null);
    }
  }

  async function createTicketImageLink(ticketId: string) {
    setLinkingTicketId(ticketId); setNotice(""); setError("");
    try {
      const response = await fetch(`/api/admin/tickets/${encodeURIComponent(ticketId)}/image-link`, { cache: "no-store" });
      const result = await response.json() as { imageUrl?: string; error?: string };
      const imageUrl = result.imageUrl;
      if (!response.ok || !imageUrl) throw new Error(result.error ?? "Création du lien impossible.");
      setTicketImageLinks((current) => ({ ...current, [ticketId]: imageUrl }));
      setNotice("Lien PNG créé; il est valable pendant 24 heures.");
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Création du lien impossible.");
    } finally {
      setLinkingTicketId(null);
    }
  }

  async function copyTicketImageLink(imageUrl: string) {
    try {
      await navigator.clipboard.writeText(new URL(imageUrl, window.location.origin).toString());
      setNotice("Lien du billet copié. Vous pouvez l’envoyer au client.");
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Copie du lien impossible.");
    }
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.assign("/");
  }

  const cards = data ? [
    ["Tickets vendus", data.stats.ticketCount, "Total émis après paiement", "ticket"],
    ["Prévente", data.stats.presale, "Tickets de catégorie Prévente", "pre"],
    ["Entrée", data.stats.entry, "Tickets de catégorie Entrée", "entry"],
    ["Paiements confirmés", data.stats.paidOrders, "Commandes réglées via Wave", "paid"],
    ["En attente", data.stats.pendingOrders, "Commandes à vérifier", "pending"],
    ["Tickets utilisés", data.stats.used, "Entrées déjà contrôlées", "used"],
  ] as const : [];

  return (
    <main className="site-bg min-h-screen px-4 py-6 sm:px-7 lg:px-10">
      <div className="mx-auto max-w-7xl">
        <header className="mb-7 flex flex-wrap items-center justify-between gap-4 border-b border-white/[.08] pb-5">
          <div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#d9b45b]/10 text-[#e9cf83]"><ShieldCheck size={23} /></div><div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#d9b45b]">Noël des jeunes</p><h1 className="serif text-2xl font-bold">Tableau de bord</h1></div></div>
          <div className="flex flex-wrap gap-2">
            <a href="/controle" className="outline-button inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold"><TicketCheck size={15} /> Contrôle</a>
            <button onClick={() => void load()} className="outline-button inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold"><RefreshCw size={14} /> Actualiser</button>
            <a href="/api/admin/export" className="gold-button inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold"><Download size={14} /> Export CSV</a>
            <button onClick={() => void logout()} className="outline-button inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold"><LogOut size={14} /> Quitter</button>
          </div>
        </header>

        {error && <p role="alert" className="mb-5 rounded-xl border border-red-300/20 bg-red-300/[.06] p-3 text-sm text-red-200">{error}</p>}
        {notice && <p role="status" className="mb-5 rounded-xl border border-emerald-300/20 bg-emerald-300/[.06] p-3 text-sm text-emerald-200">{notice}</p>}
        {!data && !error && <p className="py-16 text-center text-sm text-slate-400">Chargement des données…</p>}
        {data && <>
          <div className="mb-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map(([label, value, detail, key]) => <article key={key} className="glass-card rounded-2xl p-4 sm:p-5"><p className="text-xs font-medium text-slate-400">{label}</p><p className="serif mt-2 text-3xl font-bold text-white">{money(value)}</p><p className="mt-1 text-[10px] text-slate-500">{detail}</p></article>)}
            <article className="glass-card rounded-2xl border-[#d9b45b]/25 p-4 sm:p-5"><p className="text-xs font-medium text-slate-400">Recettes confirmées</p><p className="serif mt-2 text-3xl font-bold text-[#f0d384]">{money(data.stats.revenue)} <span className="text-base">FCFA</span></p><p className="mt-1 text-[10px] text-slate-500">Uniquement paiements vérifiés</p></article>
          </div>

          <section className="glass-card mb-7 rounded-2xl p-5 sm:p-6">
            <div className="mb-5">
              <h2 className="serif text-xl font-bold">Commandes en attente de paiement</h2>
              <p className="mt-1 text-xs text-slate-500">Vérifiez le paiement Wave avant de confirmer et d’émettre les billets.</p>
            </div>
            {data.pendingOrders.length ? <div className="grid gap-3">
              {data.pendingOrders.map((order) => <article key={order.id} className="rounded-xl border border-white/[.08] bg-white/[.02] p-4">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div>
                    <p className="font-mono text-sm font-bold text-[#e9cf83]">{order.reference}</p>
                    <p className="mt-1 text-sm font-semibold text-white">{order.buyer.firstName} {order.buyer.lastName} · {order.buyer.phone}</p>
                    <p className="mt-1 text-xs text-slate-400">Bénéficiaires : {order.recipients.map((recipient) => `${recipient.firstName} ${recipient.lastName} (${recipient.category})`).join(", ")}</p>
                    <p className="mt-2 text-xs text-slate-500">Reçue le {new Date(order.createdAt).toLocaleString("fr-FR")}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-start gap-3 sm:items-end">
                    <strong className="text-sm text-[#f0d384]">{money(order.totalAmount)} FCFA</strong>
                    <button
                      onClick={() => void confirmPayment(order.id)}
                      disabled={confirmingOrderId !== null}
                      className="gold-button rounded-full px-4 py-2.5 text-xs font-bold disabled:opacity-60"
                    >
                      {confirmingOrderId === order.id ? "VALIDATION…" : "Valider le paiement"}
                    </button>
                  </div>
                </div>
              </article>)}
              {data.stats.pendingOrders > data.pendingOrders.length && <p className="text-center text-xs text-slate-500">Les 200 commandes en attente les plus anciennes sont affichées.</p>}
            </div> : <p className="rounded-xl border border-white/[.06] p-5 text-center text-sm text-slate-500">Aucune commande en attente.</p>}
          </section>

          <section className="glass-card mb-7 rounded-2xl p-5 sm:p-6">
            <div className="mb-5"><h2 className="serif text-xl font-bold">Ventes par catégorie</h2><p className="mt-1 text-xs text-slate-500">Tickets émis après confirmation du paiement</p></div>
            <div className="grid gap-4 sm:grid-cols-2">
              {data.categorySales.map((item) => {
                const max = Math.max(1, ...data.categorySales.map((category) => category.count));
                return <div key={item.name}>
                  <div className="mb-2 flex justify-between text-xs"><span className="text-slate-300">{item.name}</span><strong className="text-[#e9cf83]">{money(item.count)}</strong></div>
                  <div role="img" aria-label={`${item.name}: ${item.count} tickets`} className="h-2 overflow-hidden rounded-full bg-white/[.07]"><div className="h-full rounded-full bg-gradient-to-r from-[#b78c3c] to-[#f0d384] transition-all duration-700" style={{ width: `${Math.max(3, item.count / max * 100)}%` }} /></div>
                </div>;
              })}
            </div>
          </section>

          <section className="glass-card overflow-hidden rounded-2xl">
            <div className="flex flex-col justify-between gap-4 border-b border-white/[.08] p-4 sm:flex-row sm:items-center sm:p-5">
              <div><h2 className="serif text-xl font-bold">Billetterie</h2><p className="mt-1 text-xs text-slate-500">Recherche et suivi des tickets émis</p></div>
              <div className="flex flex-wrap gap-2">
                <label className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={15} /><input className="field !w-52 !py-2.5 !pl-9 text-xs" placeholder="Nom, téléphone, référence…" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
                <select className="field !w-auto !py-2.5 text-xs" value={typeId} onChange={(e) => setTypeId(e.target.value)}><option value="">Toutes catégories</option>{data.types.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}</select>
                <select className="field !w-auto !py-2.5 text-xs" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Tous statuts</option><option value="VALID">Valide</option><option value="USED">Utilisé</option><option value="CANCELLED">Annulé</option></select>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-xs">
                <thead className="bg-white/[.025] text-[10px] uppercase tracking-[.12em] text-slate-500"><tr>{["N° ticket", "Commande", "Bénéficiaire", "Téléphone", "Catégorie", "Prix", "Paiement", "Ticket", "Achat", "Lien PNG", "PDF"].map((item) => <th key={item} className="px-4 py-3 font-semibold">{item}</th>)}</tr></thead>
                <tbody className="divide-y divide-white/[.06]">{data.tickets.map((ticket) => <tr key={ticket.id} className="hover:bg-white/[.025]">
                  <td className="px-4 py-3 font-mono text-[#e9cf83]">{ticket.number}</td><td className="px-4 py-3 font-mono text-slate-400">{ticket.orderReference}</td><td className="px-4 py-3 font-semibold text-white">{ticket.firstName} {ticket.lastName}</td><td className="px-4 py-3 text-slate-400">{ticket.phone}</td><td className="px-4 py-3 text-slate-300">{ticket.category}</td><td className="px-4 py-3 text-slate-300">{money(ticket.price)} F</td>
                  <td className="px-4 py-3"><span className="rounded-full bg-emerald-300/10 px-2.5 py-1 text-[10px] text-emerald-200">{ticket.paymentStatus === "PAID" ? "Payé" : ticket.paymentStatus}</span></td>
                  <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-[10px] ${ticket.status === "USED" ? "bg-orange-300/10 text-orange-200" : "bg-sky-300/10 text-sky-200"}`}>{ticket.status === "USED" ? "Utilisé" : ticket.status === "VALID" ? "Valide" : "Annulé"}</span></td>
                  <td className="px-4 py-3 text-slate-500">{new Date(ticket.createdAt).toLocaleDateString("fr-FR")}</td>
                  <td className="px-4 py-3">
                    {ticketImageLinks[ticket.id] ? <div className="flex flex-col gap-1">
                      <a href={ticketImageLinks[ticket.id]} target="_blank" rel="noreferrer" className="text-[#e9cf83] hover:text-white">Ouvrir</a>
                      <button onClick={() => void copyTicketImageLink(ticketImageLinks[ticket.id])} className="text-left text-slate-400 hover:text-white">Copier le lien</button>
                    </div> : <button disabled={linkingTicketId === ticket.id} onClick={() => void createTicketImageLink(ticket.id)} className="text-[#e9cf83] hover:text-white disabled:opacity-60">{linkingTicketId === ticket.id ? "Création…" : "Renvoyer le lien"}</button>}
                  </td>
                  <td className="px-4 py-3"><a href={`/api/admin/tickets/${ticket.id}/pdf`} className="text-[#e9cf83] hover:text-white">PDF</a></td>
                </tr>)}</tbody>
              </table>
              {!data.tickets.length && <p className="p-8 text-center text-sm text-slate-500">Aucun ticket trouvé.</p>}
              {data.tickets.length === 200 && <p className="border-t border-white/[.06] p-3 text-center text-[10px] text-slate-500">200 résultats maximum affichés. Utilisez la recherche pour affiner.</p>}
            </div>
          </section>

          <section className="mt-7 grid gap-5 lg:grid-cols-[1.2fr_.8fr]">
            <form onSubmit={saveSettings} className="glass-card rounded-2xl p-5 sm:p-6">
              <div className="mb-5 flex items-center gap-2"><Settings2 className="text-[#d9b45b]" size={18} /><h2 className="serif text-xl font-bold">Événement et tarifs</h2></div>
              <div className="grid gap-3 sm:grid-cols-2">
                {data.types.map((type) => <div key={type.id} className="rounded-xl border border-white/[.07] p-3">
                  <label className="block text-xs font-semibold text-slate-300">Nom de catégorie<input className="field mt-2" maxLength={50} value={type.name} onChange={(e) => setData({ ...data, types: data.types.map((item) => item.id === type.id ? { ...item, name: e.target.value } : item) })} /></label>
                  <label className="mt-3 block text-xs font-semibold text-slate-300">Prix en FCFA<input type="number" min="1" step="1" className="field mt-2" value={type.price} onChange={(e) => setData({ ...data, types: data.types.map((item) => item.id === type.id ? { ...item, price: Number(e.target.value) } : item) })} /></label>
                  <label className="mt-3 flex items-center gap-2 text-xs text-slate-400"><input type="checkbox" checked={type.active} onChange={(e) => setData({ ...data, types: data.types.map((item) => item.id === type.id ? { ...item, active: e.target.checked } : item) })} className="accent-[#d9b45b]" />Catégorie ouverte à la vente</label>
                </div>)}
                <label className="text-xs font-semibold text-slate-300">Nom de l’événement<input className="field mt-2" maxLength={100} value={settings.title} onChange={(e) => setSettings({ ...settings, title: e.target.value })} /></label>
                <label className="text-xs font-semibold text-slate-300">Date et heure<input type="datetime-local" className="field mt-2" value={settings.eventDate.slice(0, 16)} onChange={(e) => { if (e.target.value) setSettings({ ...settings, eventDate: new Date(e.target.value).toISOString() }); }} /></label>
                <label className="text-xs font-semibold text-slate-300">Lieu<input className="field mt-2" maxLength={200} value={settings.location} onChange={(e) => setSettings({ ...settings, location: e.target.value })} /></label>
                <label className="text-xs font-semibold text-slate-300">Téléphone organisateurs<input className="field mt-2" value={settings.contactPhone} onChange={(e) => setSettings({ ...settings, contactPhone: e.target.value })} placeholder="+221…" /></label>
                <label className="text-xs font-semibold text-slate-300">Maximum de tickets <span className="text-slate-500">(vide = illimité)</span><input type="number" min="1" className="field mt-2" value={settings.maxTickets ?? ""} onChange={(e) => setSettings({ ...settings, maxTickets: e.target.value ? Number(e.target.value) : null })} /></label>
                <label className="text-xs font-semibold text-slate-300 sm:col-span-2">Présentation<input className="field mt-2" maxLength={1000} value={settings.description} onChange={(e) => setSettings({ ...settings, description: e.target.value })} /></label>
              </div>
              <button disabled={saving} className="gold-button mt-5 rounded-full px-5 py-3 text-xs font-bold disabled:opacity-60">{saving ? "ENREGISTREMENT…" : "ENREGISTRER LES MODIFICATIONS"}</button>
            </form>
            <section className="glass-card rounded-2xl p-5 sm:p-6">
              <div className="mb-5 flex items-center gap-2"><UsersRound className="text-[#d9b45b]" size={18} /><h2 className="serif text-xl font-bold">Équipe autorisée</h2></div>
              {role === "ADMIN" ? <>
                <div className="space-y-2">{staff.map((member) => <div key={member.id} className="flex items-center justify-between gap-2 rounded-xl border border-white/[.06] p-3"><div><p className="text-xs font-semibold text-white">{member.name}</p><p className="mt-1 text-[10px] text-slate-500">{member.email}</p></div><span className="text-[9px] text-[#e9cf83]">{member.role}</span></div>)}</div>
                <form onSubmit={createStaff} className="mt-4 grid gap-2 border-t border-white/[.08] pt-4">
                  <p className="text-xs font-bold text-slate-300">Ajouter un compte organisateur</p>
                  <input required className="field !py-2.5 text-xs" placeholder="Nom" value={newStaff.name} onChange={(e) => setNewStaff({ ...newStaff, name: e.target.value })} />
                  <input required type="email" className="field !py-2.5 text-xs" placeholder="E-mail" value={newStaff.email} onChange={(e) => setNewStaff({ ...newStaff, email: e.target.value })} />
                  <input required type="password" minLength={12} className="field !py-2.5 text-xs" placeholder="Mot de passe (12 caractères min.)" value={newStaff.password} onChange={(e) => setNewStaff({ ...newStaff, password: e.target.value })} />
                  <select className="field !py-2.5 text-xs" value={newStaff.role} onChange={(e) => setNewStaff({ ...newStaff, role: e.target.value })}><option value="CHECK_IN">Agent de contrôle</option><option value="ORGANIZER">Organisateur</option><option value="ADMIN">Administrateur</option></select>
                  <button className="outline-button rounded-full px-4 py-2.5 text-xs font-semibold">Créer le compte</button>
                </form>
              </> : <p className="text-xs leading-6 text-slate-400">La gestion des comptes est réservée au rôle Administrateur.</p>}
            </section>
          </section>
        </>}
      </div>
    </main>
  );
}
