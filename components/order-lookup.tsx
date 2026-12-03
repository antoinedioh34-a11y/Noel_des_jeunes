"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, Download, Search } from "lucide-react";

type FoundTicket = { number: string; firstName: string; lastName: string; type: string; price: number; imageUrl: string; pdfUrl: string };
const money = (value: number) => new Intl.NumberFormat("fr-FR").format(value);

export default function OrderLookup() {
  const [reference, setReference] = useState("");
  const [phone, setPhone] = useState("");
  const [tickets, setTickets] = useState<FoundTicket[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setTickets([]);
    try {
      const response = await fetch("/api/orders/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference, phone }),
      });
      const data = await response.json() as { tickets?: FoundTicket[]; error?: string };
      if (!response.ok) throw new Error(data.error ?? "Recherche impossible.");
      setTickets(data.tickets ?? []);
      if (!data.tickets?.length) throw new Error("Aucun ticket associé à cette commande.");
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Recherche impossible.");
    } finally { setBusy(false); }
  }

  return (
    <main className="site-bg flex min-h-screen items-center justify-center px-4 py-10">
      <section className="glass-card w-full max-w-xl rounded-[1.8rem] p-6 sm:p-9">
        <Link href="/" className="inline-flex items-center gap-2 text-xs text-slate-400 hover:text-white"><ArrowLeft size={15} /> Accueil</Link>
        <p className="mt-7 text-[10px] font-bold uppercase tracking-[.22em] text-[#d9b45b]">Retrouver votre réservation</p>
        <h1 className="serif mt-2 text-3xl font-bold text-white">Vos tickets, à nouveau.</h1>
        <p className="mt-3 text-sm leading-6 text-slate-400">Saisissez la référence de commande et le téléphone utilisés lors de l’achat.</p>
        <form onSubmit={submit} className="mt-6 grid gap-4">
          <label className="text-xs font-semibold text-slate-300">Référence de commande<input required maxLength={60} className="field mt-2" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="NDJ-…" /></label>
          <label className="text-xs font-semibold text-slate-300">Téléphone de l’acheteur<input required inputMode="tel" maxLength={20} className="field mt-2" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+221 77 000 00 00" /></label>
          {error && <p role="alert" className="rounded-xl border border-red-300/20 bg-red-300/[.06] p-3 text-xs text-red-200">{error}</p>}
          <button disabled={busy} className="gold-button inline-flex items-center justify-center gap-2 rounded-full px-5 py-4 text-xs font-extrabold tracking-[.1em] disabled:opacity-60"><Search size={15} />{busy ? "RECHERCHE…" : "RETROUVER MES TICKETS"}</button>
        </form>
        {tickets.length > 0 && <div className="mt-6 grid gap-3">{tickets.map((ticket) => <article key={ticket.number} className="flex flex-col gap-3 rounded-xl border border-white/[.08] bg-white/[.03] p-4 sm:flex-row sm:items-center">
          <Image src={ticket.imageUrl} alt={`Billet ${ticket.number}`} width={120} height={300} unoptimized className="h-auto w-20 rounded-lg" />
          <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-white">{ticket.firstName} {ticket.lastName}</p><p className="mt-1 text-[10px] text-slate-400">{ticket.number} · {ticket.type} · {money(ticket.price)} FCFA</p></div>
          <div className="flex flex-wrap gap-2">
            <a href={ticket.imageUrl} download={`${ticket.number}.png`} className="gold-button inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-2.5 text-[10px] font-bold"><Download size={13} /> Image</a>
            <a href={ticket.pdfUrl} className="outline-button inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-2.5 text-[10px] font-bold"><Download size={13} /> PDF</a>
          </div>
        </article>)}</div>}
      </section>
    </main>
  );
}
