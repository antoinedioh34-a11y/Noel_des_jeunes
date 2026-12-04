"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { ArrowLeft, Camera, CameraOff, CheckCircle2, LoaderCircle, Search, ShieldCheck, XCircle } from "lucide-react";

type ScanResult = {
  result: "VALID" | "USED" | "INVALID";
  message: string;
  ticket?: { number: string; firstName: string; lastName: string; category: string; usedAt?: string | null };
  error?: string;
};

export default function TicketControl({ name }: { name: string }) {
  const [camera, setCamera] = useState(false);
  const [busy, setBusy] = useState(false);
  const [manual, setManual] = useState("");
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState("");
  const scanner = useRef<Html5Qrcode | null>(null);
  const busyRef = useRef(false);

  const stopCamera = useCallback(async () => {
    const active = scanner.current;
    scanner.current = null;
    setCamera(false);
    if (active) {
      try { await active.stop(); } catch { /* Camera may already be stopped. */ }
      try { await active.clear(); } catch { /* The reader can already be detached. */ }
    }
  }, []);

  const validate = useCallback(async (value: string) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true); setError("");
    await stopCamera();
    try {
      const response = await fetch("/api/admin/scan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ value }) });
      const data = await response.json() as ScanResult;
      if (!response.ok) throw new Error(data.error ?? "Vérification indisponible.");
      setResult(data);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Vérification indisponible.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [stopCamera]);

  async function startCamera() {
    setError(""); setResult(null);
    try {
      const reader = new Html5Qrcode("qr-reader");
      scanner.current = reader;
      await reader.start({ facingMode: "environment" }, { fps: 10, qrbox: { width: 240, height: 240 }, aspectRatio: 1 }, (decoded) => { void validate(decoded); }, () => undefined);
      setCamera(true);
    } catch (issue) {
      scanner.current = null;
      setCamera(false);
      setError(issue instanceof Error ? issue.message : "Impossible d’activer la caméra. Vérifiez les permissions du navigateur.");
    }
  }

  useEffect(() => () => { void stopCamera(); }, [stopCamera]);

  function submitManual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (manual.trim()) void validate(manual.trim());
  }

  const theme = result?.result === "VALID" ? "border-emerald-400/40 bg-emerald-500/[.1] text-emerald-100" : result?.result === "USED" ? "border-orange-400/40 bg-orange-400/[.1] text-orange-100" : "border-red-400/40 bg-red-500/[.1] text-red-100";

  return (
    <main className="site-bg min-h-screen px-4 py-6 sm:py-10">
      <div className="mx-auto max-w-xl">
        <header className="mb-6 flex items-center justify-between">
          <a href="/admin" className="outline-button inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold"><ArrowLeft size={15} /> Accueil admin</a>
          <span className="inline-flex items-center gap-2 text-[10px] text-slate-400"><ShieldCheck size={14} className="text-[#d9b45b]" />{name}</span>
        </header>
        <section className="glass-card rounded-[1.8rem] p-5 sm:p-8">
          <div className="text-center">
            <p className="text-[10px] font-bold uppercase tracking-[.22em] text-[#d9b45b]">Entrée · 26 décembre</p>
            <h1 className="serif mt-2 text-3xl font-bold text-white">Contrôle des tickets</h1>
            <p className="mt-2 text-xs text-slate-400">Saisissez le numéro du billet. Les anciens billets avec QR restent scannables.</p>
          </div>
          <div className="mt-6 overflow-hidden rounded-2xl border border-white/10 bg-[#020b19]">
            <div id="qr-reader" className="min-h-[270px] w-full" />
            {!camera && <div className="pointer-events-none -mt-[270px] flex h-[270px] flex-col items-center justify-center text-slate-600"><Camera size={35} /><p className="mt-3 text-xs">Zone de lecture caméra</p></div>}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {camera
              ? <button onClick={() => void stopCamera()} className="outline-button col-span-2 inline-flex items-center justify-center gap-2 rounded-full px-4 py-3.5 text-sm font-bold"><CameraOff size={17} /> Arrêter la caméra</button>
              : <button onClick={() => void startCamera()} className="gold-button col-span-2 inline-flex items-center justify-center gap-2 rounded-full px-4 py-3.5 text-sm font-bold"><Camera size={17} /> Activer la caméra</button>}
          </div>
          <div className="my-5 flex items-center gap-3 text-[10px] uppercase tracking-[.15em] text-slate-600"><span className="h-px flex-1 bg-white/10" />ou contrôle manuel<span className="h-px flex-1 bg-white/10" /></div>
          <form onSubmit={submitManual} className="flex gap-2">
            <input className="field min-w-0" value={manual} onChange={(e) => setManual(e.target.value)} placeholder="NDJ-2026-000001" aria-label="Numéro du ticket" />
            <button disabled={busy || !manual.trim()} className="gold-button inline-flex shrink-0 items-center gap-2 rounded-xl px-4 text-xs font-bold disabled:opacity-50"><Search size={16} /><span className="hidden sm:inline">Vérifier</span></button>
          </form>
          {busy && <div className="mt-5 flex items-center justify-center gap-2 text-xs text-slate-400"><LoaderCircle size={16} className="animate-spin" /> Vérification…</div>}
          {error && <p role="alert" className="mt-5 rounded-xl border border-red-300/20 bg-red-300/[.06] p-3 text-xs text-red-200">{error}</p>}
          {result && <div className={`mt-5 rounded-2xl border p-5 text-center ${theme}`} role="status">
            {result.result === "VALID" ? <CheckCircle2 className="mx-auto" size={34} /> : <XCircle className="mx-auto" size={34} />}
            <p className="mt-3 text-sm font-black tracking-[.07em]">{result.message}</p>
            {result.ticket && <div className="mt-3 text-xs leading-6"><p className="font-semibold">{result.ticket.firstName} {result.ticket.lastName}</p><p>{result.ticket.number} · {result.ticket.category}</p>{result.ticket.usedAt && <p>Utilisé le {new Date(result.ticket.usedAt).toLocaleString("fr-FR")}</p>}</div>}
          </div>}
          {result && <button onClick={() => { setResult(null); setManual(""); }} className="outline-button mt-4 w-full rounded-full px-4 py-3 text-xs font-bold">Scanner un autre ticket</button>}
        </section>
        <p className="mt-5 text-center text-[10px] leading-5 text-slate-600">Chaque billet est accepté une seule fois. La validation en ligne est requise pour éviter les doublons.</p>
      </div>
    </main>
  );
}
