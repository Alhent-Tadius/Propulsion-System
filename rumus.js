// Rumus perhitungan awal propulsi. Sumber:
// - Shaft: IACS UR M68 Rev.2, M68.3, M68.4, M68.6
// - Diameter propeller: metode Dave Gerr, Propeller Handbook (dikutip dari sumber sekunder)
// - Pitch, beban mesin, dan efisiensi: data uji Wageningen B-series
// - Cadangan gearbox 10-60% dan rasio ±10%: aturan kalkulator gearbox TGP
const KW = { PS: 0.7355, HP: 0.7457, kW: 1 };
const RUGI = 0.03; // anggapan rugi daya gearbox dan bantalan
const DAUN = { 2: 1.05, 3: 1, 4: 0.94 };

const putaranPropeller = (rpm, rasio) => rpm / rasio;
const torsi = (kw, n) => 9550 * kw / n; // Nm
const dayaShaft = kw => kw * (1 - RUGI) / KW.HP; // HP di propeller

// mm; rugi gearbox diabaikan sesuai M68.4, kuat tarik dibatasi 600 N/mm² sesuai M68.3
const diameterShaft = (kw, n, tarik, k) => 100 * k * Math.cbrt(kw / n * 560 / (Math.min(tarik, 600) + 160));

const diameterPropeller = (hp, n, daun) => DAUN[daun] * 632.7 * hp ** 0.2 / n ** 0.6; // inci
// Data uji propeller Wageningen B-series, Oosterveld & van Oossanen (1975), Reynolds 2×10^6.
// Suku: [C, s, t, u, v] = C × J^s × (P/D)^t × (luas daun)^u × (jumlah daun)^v
const SUKU_KT = [[0.00880496,0,0,0,0],[-0.204554,1,0,0,0],[0.166351,0,1,0,0],[0.158114,0,2,0,0],[-0.147581,2,0,1,0],[-0.481497,1,1,1,0],[0.415437,0,2,1,0],[0.0144043,0,0,0,1],[-0.0530054,2,0,0,1],[0.0143481,0,1,0,1],[0.0606826,1,1,0,1],[-0.0125894,0,0,1,1],[0.0109689,1,0,1,1],[-0.133698,0,3,0,0],[0.00638407,0,6,0,0],[-0.00132718,2,6,0,0],[0.168496,3,0,1,0],[-0.0507214,0,0,2,0],[0.0854559,2,0,2,0],[-0.0504475,3,0,2,0],[0.010465,1,6,2,0],[-0.00648272,2,6,2,0],[-0.00841728,0,3,0,1],[0.0168424,1,3,0,1],[-0.00102296,3,3,0,1],[-0.0317791,0,3,1,1],[0.018604,1,0,2,1],[-0.00410798,0,2,2,1],[-0.000606848,0,0,0,2],[-0.0049819,1,0,0,2],[0.0025983,2,0,0,2],[-0.000560528,3,0,0,2],[-0.00163652,1,2,0,2],[-0.000328787,1,6,0,2],[0.000116502,2,6,0,2],[0.000690904,0,0,1,2],[0.00421749,0,3,1,2],[0.0000565229,3,6,1,2],[-0.00146564,0,3,2,2]];
const SUKU_KQ = [[0.00379368,0,0,0,0],[0.00886523,2,0,0,0],[-0.032241,1,1,0,0],[0.00344778,0,2,0,0],[-0.0408811,0,1,1,0],[-0.108009,1,1,1,0],[-0.0885381,2,1,1,0],[0.188561,0,2,1,0],[-0.00370871,1,0,0,1],[0.00513696,0,1,0,1],[0.0209449,1,1,0,1],[0.00474319,2,1,0,1],[-0.00723408,2,0,1,1],[0.00438388,1,1,1,1],[-0.0269403,0,2,1,1],[0.0558082,3,0,1,0],[0.0161886,0,3,1,0],[0.00318086,1,3,1,0],[0.015896,0,0,2,0],[0.0471729,1,0,2,0],[0.0196283,3,0,2,0],[-0.0502782,0,1,2,0],[-0.030055,3,1,2,0],[0.0417122,2,2,2,0],[-0.0397722,0,3,2,0],[-0.00350024,0,6,2,0],[-0.0106854,3,0,0,1],[0.00110903,3,3,0,1],[-0.000313912,0,6,0,1],[0.0035985,3,0,1,1],[-0.00142121,0,6,1,1],[-0.00383637,1,0,2,1],[0.0126803,0,2,2,1],[-0.00318278,2,3,2,1],[0.00334268,0,6,2,1],[-0.00183491,1,1,0,2],[0.000112451,3,2,0,2],[-0.0000297228,3,6,0,2],[0.000269551,1,0,1,2],[0.00083265,2,0,1,2],[0.00155334,0,2,1,2],[0.000302683,0,6,1,2],[-0.0001843,0,0,2,2],[-0.000425399,0,3,2,2],[0.0000869243,3,3,2,2],[-0.0004659,0,6,2,2],[0.0000554194,1,6,2,2]];
const LUAS = { 2: 0.38, 3: 0.5, 4: 0.55 }; // anggapan rasio luas daun, semuanya model asli B-series
const RHO = 1025; // air laut, kg/m³
const suku = (daftar, J, pd, z) => daftar.reduce((a, [c, s, t, u, v]) => a + c * J ** s * pd ** t * LUAS[z] ** u * z ** v, 0);

// kerja propeller pada putaran penuh. D dan P dalam inci, wake = bagian kecepatan yang hilang di belakang lambung
function kerjaPropeller(D, P, n, daun, knot, wake) {
  const d = D * 0.0254, rps = n / 60, J = knot * 0.514444 * (1 - wake) / (rps * d), pd = P / D;
  const kt = suku(SUKU_KT, J, pd, daun), kq = suku(SUKU_KQ, J, pd, daun);
  return { J, pd, kt, kq, efisiensi: J / (2 * Math.PI) * kt / kq, kw: 2 * Math.PI * RHO * rps ** 3 * d ** 5 * kq / 1000 };
}

// Pitch yang membuat propeller menyerap tepat kwMasuk; null bila di luar rentang uji P/D 0,5-1,4
function pitchSeimbang(D, n, daun, knot, wake, kwMasuk) {
  const beban = P => kerjaPropeller(D, P, n, daun, knot, wake);
  let lo = 0.5 * D, hi = 1.4 * D;
  if (beban(lo).kw > kwMasuk || beban(hi).kw < kwMasuk) return null;
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; beban(m).kw < kwMasuk ? lo = m : hi = m; }
  const k = beban(lo);
  return k.kt > 0 ? lo : null;
}

// Jarak bantalan paling jauh (mm), panduan Germanischer Lloyd
function jarakBantalan(d, n, jenis) {
  const [k1, k2] = jenis === "oli" ? [450, 8400] : [280, 5200];
  return n <= 350 ? k1 * Math.sqrt(d) : k2 * Math.sqrt(d / n);
}

// Anggapan per jenis kapal: koefisien blok, lebar/sarat, dan wake. LCT mengikuti contoh LCT Indonesia (Cb 0,74-0,87; B/T 4,8-5,6), lainnya perkiraan umum.
const LAMBUNG = { gemuk: { cb: 0.8, bt: 5, wake: 0.25 }, sedang: { cb: 0.5, bt: 3, wake: 0.2 }, cepat: { cb: 0.42, bt: 5, wake: 0.05 } };

// Kecepatan dari panjang, lebar (m), dan HP total di propeller: rumus kecepatan Gerr; kapal cepat juga rumus Crouch (C = 150)
function perkiraanKecepatan(jenis, panjang, lebar, hpTotal) {
  const { cb, bt } = LAMBUNG[jenis], lwl = 0.95 * panjang, sarat = lebar / bt, ton = lwl * lebar * sarat * cb * 1.025;
  const lbPerHp = ton * 2204.62 / hpTotal, akar = Math.sqrt(lwl / 0.3048), sl = 10.665 / Math.cbrt(lbPerHp);
  const knot = jenis === "cepat" ? Math.max(Math.min(sl, 2.9) * akar, 150 / Math.sqrt(lbPerHp)) : Math.min(sl, 1.34) * akar;
  return { knot, ton, sarat };
}

function cariGearbox(daftar, merek, kw, rpm, rasio) {
  const hasil = [];
  for (const g of daftar) {
    if (merek && g.b !== merek) continue;
    for (const [rs, c, lo, hi] of g.g) {
      if (rpm < lo || rpm > hi) continue;
      const kapasitas = c * rpm, cadangan = kapasitas / kw - 1;
      if (cadangan < 0.1 || cadangan > 0.6) continue;
      const r = rs.reduce((a, b) => Math.abs(b - rasio) < Math.abs(a - rasio) ? b : a);
      if (Math.abs(r - rasio) / rasio > 0.1) continue;
      hasil.push({ merek: g.b, nama: g.n, rasio: r, kapasitas, cadangan, dorong: g.th, berat: g.wt });
    }
  }
  return hasil.sort((a, b) => a.cadangan - b.cadangan || a.berat - b.berat);
}

// Efisiensi tertinggi dari semua rasio gearbox yang tersedia, dengan diameter paling besar Dmaks
function setelanTerbaik(daftar, merek, kw, rpm, daun, knot, wake, Dmaks) {
  const rasio = new Set(daftar.filter(g => !merek || g.b === merek).flatMap(g => g.g.flatMap(x => x[0])));
  let terbaik = null;
  for (const r of rasio) {
    if (!cariGearbox(daftar, merek, kw, rpm, r).some(g => g.rasio === r)) continue;
    for (let b = 1; b > 0.65; b -= 0.06) {
      const D = Dmaks * b, P = pitchSeimbang(D, rpm / r, daun, knot, wake, kw * (1 - RUGI));
      if (!P) continue;
      const e = kerjaPropeller(D, P, rpm / r, daun, knot, wake).efisiensi;
      if (!terbaik || e > terbaik.efisiensi) terbaik = { rasio: r, D, P, efisiensi: e };
    }
  }
  return terbaik;
}

if (typeof module !== "undefined") module.exports = { KW, putaranPropeller, torsi, dayaShaft, diameterShaft, diameterPropeller, kerjaPropeller, pitchSeimbang, setelanTerbaik, jarakBantalan, perkiraanKecepatan, cariGearbox };
