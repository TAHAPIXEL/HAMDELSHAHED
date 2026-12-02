"use client";

import { useEffect, useState } from "react";
import { currentUser, ensureSeed, logout, restoreSession, type User } from "@/lib/model";
import { Splash, ToastProvider, useDbTick } from "@/components/ui";
import { isReadOnly, READ_ONLY_MSG } from "@/lib/store";
import Auth from "@/components/Auth";
import Shell from "@/components/Shell";
import PermissionGate from "@/components/PermissionGate";
import { stopNativeNotify } from "@/lib/notifyClient";

/** نوار وضعیت آفلاین: فقط‌خواندنی بودن را آشکار می‌کند و تا برقراری اتصال باقی می‌ماند */
function OfflineBanner() {
  useDbTick();
  if (!isReadOnly()) return null;
  return (
    <div role="status" className="fixed inset-x-0 top-0 z-[60] bg-amber-500 px-4 py-2 text-center text-xs font-bold text-white">
      {READ_ONLY_MSG}
    </div>
  );
}

export default function Page() {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [loadError, setLoadError] = useState("");
  const [loadNetwork, setLoadNetwork] = useState(false);

  useEffect(() => {
    let alive = true;
    const minSplash = new Promise((r) => setTimeout(r, 1400));
    (async () => {
      try {
        await restoreSession();
        ensureSeed();
      } catch (err) {
        if (alive) {
          setLoadError((err as Error).message);
          setLoadNetwork((err as { status?: number }).status === 0);
        }
      }
      await minSplash;
      if (alive) {
        setUser(currentUser());
        setReady(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const handleLogout = () => {
    void stopNativeNotify();
    logout();
    setUser(null);
  };

  // خطای شبکه: فقط دوباره بارگذاری می‌کنیم و نشست را نگه می‌داریم (کاربر خارج نمی‌شود).
  // سایر خطاها: نشست پاک می‌شود و صفحه‌ی ورود نشان داده می‌شود.
  const retryToLogin = () => {
    if (loadNetwork) {
      window.location.reload();
      return;
    }
    setLoadError("");
    handleLogout();
  };

  return (
    <ToastProvider>
      {!ready ? (
        <Splash />
      ) : loadError ? (
        <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
          <p className="text-sm font-bold text-rose-600">{loadError}</p>
          <button className="btn-primary" onClick={retryToLogin}>
            {loadNetwork ? "اتصال را بررسی کنید و دوباره تلاش کنید" : "تلاش دوباره"}
          </button>
        </div>
      ) : user ? (
        <Shell user={user} onLogout={handleLogout} />
      ) : (
        <Auth onAuth={(u) => setUser(u)} />
      )}
      {ready && user && <OfflineBanner />}
      {/* دروازه‌ی دسترسی: پس از لودینگ، روی هر صفحه‌ای که باز است می‌نشیند و در هر بازگشت به برنامه بررسی می‌شود */}
      {ready && <PermissionGate />}
    </ToastProvider>
  );
}
