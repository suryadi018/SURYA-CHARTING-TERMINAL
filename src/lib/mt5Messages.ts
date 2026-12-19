export function formatMt5BrokerError(rawMessage?: string): string {
  const msg = (rawMessage || '').trim();
  if (!msg) {
    return 'Ditolak oleh terminal MT5.';
  }
  if (/10031|absence of network connection|no connection with trade server/i.test(msg)) {
    if (/koneksi terminal mt5|cek indikator koneksi/i.test(msg)) {
      return msg;
    }
    return `${msg} — Koneksi terminal MT5 ke server broker sedang terputus (bukan error dari web). Cek indikator koneksi kbps di pojok kanan bawah MT5, pastikan internet/VPS stabil, lalu kirim ulang order.`;
  }
  return msg;
}
