"use client";
import { useCallback, useEffect, useState } from "react";
import type { Holding } from "@/lib/checklist.ts";
import { post } from "./useGet";

const bytes = (s: string) => { const b = atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
const can = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
type State = "wait" | "off" | "on" | "busy" | "blocked" | "install" | "never";

export function AlertsBox({ held }: { held: Holding[] }) {
  const [state, set] = useState<State>("wait"), [note, setNote] = useState("");
  const symbols = held.map((h) => h.symbol).join(",");
  useEffect(() => {
    if (!can()) { const apple = /iphone|ipad/i.test(navigator.userAgent); return set(apple ? "install" : "never"); }
    navigator.serviceWorker.register("/sw.js").then((r) => r.pushManager.getSubscription()).then((s) => set(s && Notification.permission === "granted" ? "on" : Notification.permission === "denied" ? "blocked" : "off"), () => set("never"));
  }, []);
  // When the list of stocks changes, the server learns the new names (never amounts).
  useEffect(() => {
    if (state !== "on") return;
    const t = setTimeout(async () => { const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (s) post("/api/alerts", { sub: s.toJSON(), symbols: symbols.split(",").filter(Boolean) }).catch(() => {}); }, 1500);
    return () => clearTimeout(t);
  }, [symbols, state]);
  const on = useCallback(async () => {
    set("busy"); setNote("");
    try {
      if ((await Notification.requestPermission()) !== "granted") return set(Notification.permission === "denied" ? "blocked" : "off");
      const { key } = await (await fetch("/api/alerts")).json(), reg = await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }));
      const { ok } = await post<{ ok: boolean }>("/api/alerts", { sub: sub.toJSON(), symbols: symbols.split(",").filter(Boolean), test: true });
      set("on"); setNote(ok ? "A test message is on its way to this phone." : "Alerts are on, but the test message did not go through.");
    } catch { set("off"); setNote("Alerts could not be turned on. Try again in a minute."); }
  }, [symbols]);
  const off = useCallback(async () => {
    const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (s) { await fetch("/api/alerts", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: s.endpoint }) }).catch(() => {}); await s.unsubscribe(); }
    set("off"); setNote("Alerts are off.");
  }, []);
  if (state === "wait") return null;
  return (
    <section className="card alerts">
      <h3>Alerts on this phone</h3>
      {state === "on" ? <p>On. You will hear about big news for your stocks, moves of 5% or more, and a short report after the market closes. Alerts can come up to an hour late.</p>
        : state === "blocked" ? <p>Notifications are blocked for this site. Open your browser’s site settings, allow notifications, then come back.</p>
        : state === "install" ? <p>On an iPhone, first tap Share, then “Add to Home Screen”. Open the app from there to turn alerts on.</p>
        : state === "never" ? <p>This browser cannot show alerts. Chrome on an Android phone can.</p>
        : <p>Get a message when big news may affect your stocks, and a short report after the market closes.</p>}
      {(state === "off" || state === "busy") && <button className="main" disabled={state === "busy"} onClick={on}>{state === "busy" ? "Turning on" : "Turn on alerts"}</button>}
      {state === "on" && <button className="link" onClick={off}>Turn off</button>}
      {note && <p className="small" role="status">{note}</p>}
    </section>
  );
}
