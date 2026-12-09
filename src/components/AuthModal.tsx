import React, { useEffect, useState } from 'react';
import { Cloud, LogOut, ShieldCheck, X } from 'lucide-react';
import { useTerminal } from '../context/TerminalContext';

export function AuthModal() {
  const {
    authModalOpen,
    setAuthModalOpen,
    signInWithGoogle,
    logout,
    user,
    isGuest,
    cloudSyncStatus,
    drawings,
    positions,
    activityHistory,
  } = useTerminal();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAuthModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authModalOpen, setAuthModalOpen]);

  if (!authModalOpen) return null;

  const handleGoogleSignIn = async () => {
    setError(null);
    setBusy(true);
    try {
      await signInWithGoogle();
      setAuthModalOpen(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed';
      if (msg.includes('unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'domain ini';
        setError(
          `Domain "${host}" belum diizinkan di Firebase Authentication. Tambahkan "${host}" ke Firebase Console → Authentication → Settings → Authorized domains.`
        );
      } else if (msg.includes('popup-closed')) {
        setError('Jendela login Google ditutup sebelum proses masuk selesai.');
      } else if (msg.includes('popup-blocked')) {
        setError('Pop-up login Google diblokir browser. Izinkan pop-up untuk situs ini lalu coba lagi.');
      } else {
        setError(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    setBusy(true);
    setError(null);
    try {
      await logout();
      setAuthModalOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      role="dialog"
      aria-label="Google Account Sign-In"
    >
      <div className="w-full max-w-md bg-[#0D131F] border border-slate-700 rounded-lg p-6 space-y-5 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              {isGuest ? 'Masuk ke SURYA BAFFET TERMINAL' : 'Akun Google Terhubung'}
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Login dengan akun Google untuk menyimpan otomatis semua drawing tools, favorit toolbar, riwayat entri posisi, aktivitas terminal, layout, dan riwayat AI lintas perangkat.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close authentication modal"
            onClick={() => setAuthModalOpen(false)}
            className="text-slate-400 hover:text-slate-100 p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="bg-rose-950/50 border border-rose-500/40 text-rose-300 text-xs px-3 py-2 rounded">
            {error}
          </div>
        )}

        {isGuest ? (
          <div className="space-y-4">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={busy}
              className="gsi-material-button w-full"
            >
              <div className="gsi-material-button-content-wrapper">
                <div className="gsi-material-button-icon">
                  <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                    <path fill="none" d="M0 0h48v48H0z" />
                  </svg>
                </div>
                <span className="gsi-material-button-contents">
                  {busy ? 'Menghubungkan Akun Google...' : 'Sign in with Google'}
                </span>
              </div>
            </button>

            <div className="bg-[#131B2B]/70 border border-slate-800 rounded-md p-3 space-y-1.5 text-[11px] text-slate-300">
              <div className="flex items-center gap-1.5 font-semibold text-amber-400">
                <Cloud className="w-3.5 h-3.5" />
                <span>Sinkronisasi Cloud Lintas Perangkat</span>
              </div>
              <p className="text-slate-400 leading-relaxed">
                Login dari HP lain atau laptop berbeda tetap memuat drawing chart, alat favorit, posisi trading, dan riwayat aktivitas Anda tanpa hilang.
              </p>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-400 pt-1">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Verifikasi Google sekali klik · Tanpa kata sandi terpisah</span>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-3 bg-[#131B2B] border border-slate-800 rounded-md">
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full object-cover"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-amber-600 text-white font-display font-bold flex items-center justify-center">
                  {(user?.name || 'S').charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-slate-100 truncate">{user?.name}</div>
                <div className="text-xs text-slate-400 truncate">{user?.email}</div>
                <div className="text-[11px] font-mono text-amber-400 mt-0.5">{user?.tier} TIER</div>
              </div>
            </div>

            <div className="p-3 bg-[#131B2B]/60 border border-slate-800 rounded-md space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-slate-300 font-medium">
                  <Cloud className="w-3.5 h-3.5 text-emerald-400" />
                  Cloud Backup Akun Google
                </span>
                <span
                  className={`font-mono text-[11px] ${
                    cloudSyncStatus.status === 'error'
                      ? 'text-rose-400'
                      : cloudSyncStatus.status === 'syncing'
                      ? 'text-amber-400'
                      : 'text-emerald-400'
                  }`}
                >
                  {cloudSyncStatus.status === 'error'
                    ? 'Sync Error'
                    : cloudSyncStatus.status === 'syncing'
                    ? 'Menyinkronkan...'
                    : 'Tersinkron'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1 font-mono text-[11px] text-center">
                <div className="bg-[#090E18] border border-slate-800 rounded p-2">
                  <div className="text-slate-100 font-bold">{drawings.length}</div>
                  <div className="text-slate-500 text-[10px] font-sans">Drawings</div>
                </div>
                <div className="bg-[#090E18] border border-slate-800 rounded p-2">
                  <div className="text-slate-100 font-bold">{positions.length}</div>
                  <div className="text-slate-500 text-[10px] font-sans">Entri Trade</div>
                </div>
                <div className="bg-[#090E18] border border-slate-800 rounded p-2">
                  <div className="text-slate-100 font-bold">{activityHistory.length}</div>
                  <div className="text-slate-500 text-[10px] font-sans">Riwayat</div>
                </div>
              </div>
              {cloudSyncStatus.errorMessage && (
                <p className="text-[11px] text-rose-300">{cloudSyncStatus.errorMessage}</p>
              )}
            </div>

            <button
              type="button"
              onClick={handleLogout}
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-medium bg-[#131B2B] hover:bg-slate-800 border border-slate-700 text-rose-400 rounded transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              Keluar dari Akun Google
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
