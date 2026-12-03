"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, CheckCircle2, Clock3, Download, Home, LoaderCircle, Share2, XCircle } from "lucide-react";

type OrderInfo = {
  status: "PENDING" | "PAID" | "CANCELLED" | "FAILED";
  totalAmount: number;
  reference: string;
  paymentUrl: string | null;
  autoVerify: boolean;
  eventDate: string;
  contactPhone: string;
  buyer: { firstName: string; lastName: string };
  tickets: { id: string; number: string; firstName: string; lastName: string; type: string; price: number; imageUrl: string; pdfUrl: string }[];
};
const money = (value: number) => new Intl.NumberFormat("fr-FR").format(value);

export default function OrderStatus() {
  const params = useSearchParams();
  const reference = params.get("reference") ?? "";
  const access = params.get("access") ?? "";
  const [order, setOrder] = useState<OrderInfo | null>(null);
  const [error, setError] = useState("");
  const [refreshCount, setRefreshCount] = useState(0);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      try {
        const query = new URLSearchParams({ reference, access });
        const response = await fetch(`/api/orders/status?${query}`, { cache: "no-store" });
        const data = await response.json() as OrderInfo & { error?: string };
        if (!response.ok) throw new Error(data.error ?? "Impossible de vérifier la commande.");
        if (!active) return;
        setOrder(data);
        setError("");
        if (data.status === "PENDING") timer = setTimeout(check, data.autoVerify ? 5000 : 15000);
      } catch (issue) {
        if (!active) return;
        setError(issue instanceof Error ? issue.message : "Vérification momentanément indisponible.");
        timer = setTimeout(check, 7000);
      }
    };
    if (reference && access) void check();
    else setError("Le lien de commande est incomplet. Vérifiez le lien reçu après votre achat.");
    return () => { active = false; clearTimeout(timer); };
  }, [reference, access, refreshCount]);

  const paid = order?.status === "PAID";
  const cancelled = order?.status === "CANCELLED" || order?.status === "FAILED";
  const share = (ticket: NonNullable<OrderInfo>["tickets"][number]) => {
    const text = `Mon ticket ${ticket.number} pour le Noël des jeunes — 26 décembre à 20h, Sibassor.`;
    const imageUrl = new URL(ticket.imageUrl, window.location.origin).toString();
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${imageUrl}`)}`, "_blank", "noopener,noreferrer");
  };

  return (
    <main className="site-bg flex min-h-screen items-center justify-center px-4 py-12">
      {paid && <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">{Array.from({ length: 34 }, (_, index) => <i key={index} className="absolute h-2 w-2 animate-bounce rounded-sm bg-[#d9b45b]" style={{ left: `${(index * 37) % 100}%`, top: `${(index * 19) % 100}%`, opacity: .7, animationDelay: `${(index % 9) * .17}s`, animationDuration: `${1.2 + (index % 4) * .2}s` }} />)}</div>}
      <section className="glass-card relative w-full max-w-2xl rounded-[2rem] p-6 text-center sm:p-10">
        {!order && !error && <LoaderCircle className="mx-auto animate-spin text-[#d9b45b]" size={38} />}
        {paid ? <>
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-400/10 text-emerald-300"><CheckCircle2 size={38} /></div>
          <p className="mt-5 text-xs font-bold uppercase tracking-[.22em] text-[#d9b45b]">Paiement validé</p>
          <h1 className="serif mt-2 text-4xl font-bold text-white sm:text-5xl">Félicitations !</h1>
          <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-slate-300">Votre paiement a été effectué avec succès. Vos tickets pour le Noël des jeunes du {new Date(order.eventDate).toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "Africa/Dakar" })} sont disponibles.</p>
          <div className="mt-6 rounded-2xl border border-white/[.08] bg-white/[.035] p-4 text-left">
            <p className="text-xs text-slate-400">Commande de <span className="font-semibold text-white">{order.buyer.firstName} {order.buyer.lastName}</span></p>
            <p className="mt-2 text-xs text-slate-400">{order.tickets.length} ticket(s) · Total réglé <strong className="text-[#f0d384]">{money(order.totalAmount)} FCFA</strong></p>
          </div>
          <div className="mt-4 grid gap-3 text-left">
            {order.tickets.map((ticket) => <article key={ticket.id} className="rounded-2xl border border-[#d9b45b]/20 bg-[#06162d]/60 p-4 sm:flex sm:items-center sm:justify-between">
              <Image src={ticket.imageUrl} alt={`Billet ${ticket.number}`} width={360} height={900} unoptimized className="mx-auto h-auto w-full max-w-[300px] rounded-xl sm:mx-0" />
              <div className="mt-4 sm:ml-5 sm:mt-0">
                <p className="font-semibold text-white">{ticket.firstName} {ticket.lastName}</p>
                <p className="mt-1 text-xs text-slate-400">{ticket.number} · {ticket.type} · {money(ticket.price)} FCFA</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a href={ticket.imageUrl} download={`${ticket.number}.png`} className="gold-button inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold"><Download size={14} /> Télécharger le billet (image)</a>
                  <a href={ticket.pdfUrl} className="outline-button inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold"><Download size={14} /> PDF</a>
                  <button onClick={() => share(ticket)} className="outline-button inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold"><Share2 size={14} /> WhatsApp</button>
                </div>
              </div>
            </article>)}
          </div>
        </> : cancelled ? <>
          <XCircle className="mx-auto text-orange-300" size={42} />
          <h1 className="serif mt-4 text-3xl font-bold">Paiement non confirmé</h1>
          <p className="mt-3 text-sm leading-6 text-slate-300">La session de paiement a été annulée ou a expiré. Aucun ticket n’a été émis. Vous pouvez recommencer votre réservation.</p>
        </> : <>
          <Clock3 className="mx-auto text-[#e3c56f]" size={42} />
          <h1 className="serif mt-4 text-3xl font-bold text-white">{order?.autoVerify ? "Vérification du paiement" : "Commande enregistrée"}</h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-300">
            {order?.autoVerify
              ? "Nous vérifions l’état de votre paiement directement auprès de Wave. Cette page ne confirme pas le paiement à elle seule."
              : "Réglez le montant exact ci-dessous avec le lien marchand Wave. Le paiement devra ensuite être confirmé avant l’émission des tickets."}
          </p>
          {order && !order.autoVerify && <>
            <div className="mt-5 rounded-2xl border border-[#d9b45b]/20 bg-[#d9b45b]/[.05] p-4 text-left">
              <p className="text-xs text-slate-400">Montant à payer</p>
              <p className="mt-1 text-2xl font-bold text-[#f0d384]">{money(order.totalAmount)} FCFA</p>
              <p className="mt-3 text-xs text-slate-400">Référence de commande</p>
              <p className="mt-1 break-all font-mono text-xs text-white">{order.reference}</p>
            </div>
            {order.paymentUrl && <a href={order.paymentUrl} className="gold-button mt-5 inline-flex items-center gap-2 rounded-full px-6 py-3 text-xs font-bold">
              Payer avec Wave <ArrowRight size={15} />
            </a>}
            <p className="mt-4 text-xs leading-5 text-amber-100/70">
              Si Wave vous demande le montant, saisissez celui indiqué ci-dessus. Indiquez <strong>{order.reference}</strong> dans le motif du paiement. Si ce n’est pas possible, envoyez la capture du paiement aux organisateurs en joignant cette référence. Votre commande reste en attente jusqu’à sa validation.
            </p>
            {order.contactPhone.replace(/\D/g, "") && <a
              href={`https://wa.me/${order.contactPhone.replace(/\D/g, "")}?text=${encodeURIComponent(`Bonjour, voici la capture de paiement pour la commande ${order.reference}.`)}`}
              target="_blank"
              rel="noreferrer"
              className="outline-button mt-4 inline-flex items-center gap-2 rounded-full px-5 py-3 text-xs font-bold"
            >
              <Share2 size={14} /> Envoyer la capture sur WhatsApp
            </a>}
            <button onClick={() => setRefreshCount((count) => count + 1)} className="outline-button mt-4 rounded-full px-5 py-3 text-xs font-bold">
              Actualiser le statut
            </button>
          </>}
          {error && <p role="alert" className="mt-5 rounded-xl border border-red-300/20 bg-red-300/[.06] p-3 text-xs text-red-200">{error}</p>}
          {order?.status === "PENDING" && <div className="mt-5 inline-flex items-center gap-2 text-xs text-slate-500"><LoaderCircle className="animate-spin" size={14} />{order.autoVerify ? "Vérification en cours…" : "En attente de validation; actualisation automatique…"}</div>}
        </>}
        <div className="mt-7"><Link href="/" className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-white"><Home size={15} /> Retour à l’accueil</Link></div>
      </section>
    </main>
  );
}
