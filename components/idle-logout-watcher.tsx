"use client";

import { signOut, useSession } from "next-auth/react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

const ACTIVITY_EVENTS = ["mousedown", "keydown", "touchstart", "scroll"] as const;
const UPDATE_THROTTLE_MS = 60_000; // at most one activity tick per 60s
const WARNING_LEAD_MS = 60_000; // show the warning ~1 min before expiry
const BROADCAST_CHANNEL_NAME = "idle-logout";

type BroadcastMessage = { type: "activity" } | { type: "logout" };

/**
 * Mounted once in the authenticated shell. Watches real user interaction
 * (throttled), ticks the session's activity clock via useSession().update()
 * (which the jwt callback treats as genuine activity — a passive read never
 * does), warns ~1 minute before the configured idle timeout, and signs out
 * on expiry. Synced across tabs via BroadcastChannel so one idle tab isn't
 * signed out early while another tab is actively in use, and a logout in
 * one tab signs out every tab.
 */
export function IdleLogoutWatcher() {
  const { update } = useSession();
  const [timeoutMinutes, setTimeoutMinutes] = useState<number | null>(null);
  const [warning, setWarning] = useState(false);

  const lastUpdateTickRef = useRef(0);
  const warningTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const logoutTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  // Populated inside the effect below so stayLoggedIn() can reset this tab's
  // own timers directly — BroadcastChannel never delivers a tab's own
  // messages back to itself, so broadcasting alone doesn't reschedule here.
  const scheduleTimersRef = useRef<() => void>(() => {});

  useEffect(() => {
    let cancelled = false;
    fetch("/api/settings")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) setTimeoutMinutes(data.idleTimeoutMinutes);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (timeoutMinutes === null) return;

    const channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    channelRef.current = channel;

    function clearTimers() {
      if (warningTimerRef.current) clearTimeout(warningTimerRef.current);
      if (logoutTimerRef.current) clearTimeout(logoutTimerRef.current);
    }

    function scheduleTimers() {
      clearTimers();
      setWarning(false);

      const timeoutMs = timeoutMinutes! * 60 * 1000;
      // Cap the lead time so a short timeout (e.g. 1 minute) still gets a
      // warning shown *before* expiry instead of firing instantly (delay 0)
      // when timeoutMs <= WARNING_LEAD_MS.
      const warningLeadMs = Math.min(WARNING_LEAD_MS, timeoutMs / 2);
      const warningDelay = Math.max(timeoutMs - warningLeadMs, 0);

      warningTimerRef.current = setTimeout(() => setWarning(true), warningDelay);
      logoutTimerRef.current = setTimeout(() => {
        channelRef.current?.postMessage({ type: "logout" } satisfies BroadcastMessage);
        void signOut({ callbackUrl: "/login?reason=idle" });
      }, timeoutMs);
    }

    scheduleTimersRef.current = scheduleTimers;

    function tick(broadcast: boolean) {
      scheduleTimers();

      const now = Date.now();
      if (now - lastUpdateTickRef.current >= UPDATE_THROTTLE_MS) {
        lastUpdateTickRef.current = now;
        void update();
        if (broadcast) channelRef.current?.postMessage({ type: "activity" } satisfies BroadcastMessage);
      }
    }

    function handleActivity() {
      tick(true);
    }

    function handleBroadcast(event: MessageEvent<BroadcastMessage>) {
      if (event.data.type === "activity") {
        scheduleTimers();
      } else if (event.data.type === "logout") {
        void signOut({ callbackUrl: "/login?reason=idle" });
      }
    }

    for (const eventName of ACTIVITY_EVENTS) {
      window.addEventListener(eventName, handleActivity, { passive: true });
    }
    channel.addEventListener("message", handleBroadcast);

    scheduleTimers();

    return () => {
      clearTimers();
      for (const eventName of ACTIVITY_EVENTS) {
        window.removeEventListener(eventName, handleActivity);
      }
      channel.removeEventListener("message", handleBroadcast);
      channel.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeoutMinutes]);

  function stayLoggedIn() {
    setWarning(false);
    lastUpdateTickRef.current = 0; // force the next tick to actually ping
    void update();
    // Reschedule this tab's own timers — a broadcast message is never
    // delivered back to the tab that sent it.
    scheduleTimersRef.current();
    channelRef.current?.postMessage({ type: "activity" } satisfies BroadcastMessage);
  }

  if (!warning) return null;

  return (
    <div className="fixed inset-x-0 bottom-4 z-50 mx-auto flex w-fit max-w-[calc(100%-2rem)] items-center gap-3 rounded-radius-lg border border-border bg-surface p-4 shadow-lg">
      <p className="text-sm">
        La sessió es tancarà per inactivitat en menys d&apos;un minut.
      </p>
      <Button type="button" size="sm" onClick={stayLoggedIn}>
        Continua la sessió
      </Button>
    </div>
  );
}
