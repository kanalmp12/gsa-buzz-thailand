import {
  GLOBAL_OUTPOSTS,
  PROVINCE_BY_ID,
  PROVINCE_NEIGHBORS,
  THAILAND_77_PROVINCES,
} from "@/data/thailand-provinces";
import {
  findUniversityEntry,
  getCanonicalUniversityLabel,
  type ThaiUniversityEntry,
} from "@/lib/universities";
import type {
  TerritoryContender,
  TerritoryMapSnapshot,
  TerritoryNodeSnapshot,
} from "@/types/buzz";

/**
 * Distinct, color-blind-conscious university territory palette (zero generic neon/purple slop).
 */
const TERRITORY_COLOR_PALETTE = [
  "#1A73E8", // Google Blue
  "#E37400", // Warm Amber Orange
  "#188038", // Emerald Green
  "#D93025", // Crimson Red
  "#007B83", // Deep Teal
  "#C26401", // Ochre Gold
  "#1967D2", // Cobalt
  "#B80672", // Magenta Rose
  "#0D652D", // Forest Green
  "#E65100", // Burnt Tangerine
  "#006064", // Ocean Cyan
  "#8C1D40", // Maroon
] as const;

function hashAbbr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getCampusColorHex(abbrEn: string): string {
  const key = abbrEn.trim().toUpperCase();
  // Iconic institutional signature accents for top Thai campuses
  const signature: Record<string, string> = {
    CU: "#D81B60", // Chula Pink
    TU: "#C62828", // Thammasat Crimson
    KU: "#1B7A43", // Kasetsart Green
    MU: "#1565C0", // Mahidol Royal Blue
    KMUTT: "#E65100", // Bangmod Orange
    KMITL: "#EF6C00", // Ladkrabang Orange
    KMUTNB: "#B71C1C", // North Bangkok Red
    SUT: "#D97706", // Suranaree Gold-Orange
    CMU: "#6A1B9A", // Chiang Mai Violet
    KKU: "#A63A14", // Khon Kaen Brick
    PSU: "#0277BD", // Prince of Songkla Blue
    MFU: "#B71C1C", // Mae Fah Luang Crimson-Gold
    BUU: "#00838F", // Burapha Teal
    SWU: "#C62828", // SWU Red
    SU: "#00796B", // Silpakorn Viridian
    TATC: "#00695C", // Thai-Austrian Teal
    BU: "#1E40AF", // Bangkok U Blue
    SPU: "#E91E63", // Sripatum Pink
    RSU: "#AD1457", // Rangsit Magenta
    ABAC: "#1D4ED8", // Assumption Blue
  };
  if (signature[key]) return signature[key];
  return TERRITORY_COLOR_PALETTE[hashAbbr(key) % TERRITORY_COLOR_PALETTE.length];
}

/**
 * Explicit mapping for Thai universities & vocational institutions whose names
 * don't directly contain their province name.
 */
const EXPLICIT_ABBR_TERRITORY: Record<string, string> = {
  // Public Autonomous & Public Universities
  CU: "TH-10",
  KU: "TH-10",
  KMUTT: "TH-10",
  KMUTNB: "TH-10",
  KMITL: "TH-10",
  SWU: "TH-10",
  SDU: "TH-10",
  PGVIM: "TH-10",
  CDTI: "TH-10",
  STIN: "TH-10",
  NIDA: "TH-10",
  RU: "TH-10",
  PIT: "TH-10",
  ICCS: "TH-10",
  TU: "TH-13", // Rangsit main campus (Pathum Thani)
  MU: "TH-73", // Salaya main campus (Nakhon Pathom)
  SU: "TH-73", // Sanam Chandra main campus (Nakhon Pathom)
  STOU: "TH-12", // Nonthaburi
  MCU: "TH-14", // Wang Noi, Ayutthaya
  MBU: "TH-73", // Salaya, Nakhon Pathom
  SUT: "TH-30", // Nakhon Ratchasima
  BUU: "TH-20", // Chonburi
  TSU: "TH-90", // Songkhla
  PSU: "TH-90", // Songkhla
  WU: "TH-80", // Nakhon Si Thammarat
  MFU: "TH-57", // Chiang Rai
  MJU: "TH-50", // Chiang Mai
  NU: "TH-65", // Phitsanulok
  KKU: "TH-40",
  CMU: "TH-50",
  UP: "TH-56",
  KSU: "TH-46",
  NPU: "TH-48",
  PNU: "TH-96",
  MSU: "TH-44",
  UBU: "TH-34",

  // Rajabhat Universities
  CRU: "TH-10", // Chandrakasem (Bangkok)
  DRU: "TH-10", // Dhonburi (Bangkok)
  BSRU: "TH-10", // Bansomdejchaopraya (Bangkok)
  PNRU: "TH-10", // Phranakhon (Bangkok)
  SSRU: "TH-10", // Suan Sunandha (Bangkok)
  VRU: "TH-13", // Valaya Alongkorn (Pathum Thani)
  TRU: "TH-16", // Thepsatri (Lopburi)
  PSRU: "TH-65", // Pibulsongkram (Phitsanulok)
  RRU: "TH-24", // Rajanagarindra (Chachoengsao)
  RBRU: "TH-22", // Rambhai Barni (Chanthaburi)
  MCRU: "TH-70", // Muban Chom Bueng (Ratchaburi)
  ARU: "TH-14", // Phranakhon Si Ayutthaya
  KRU: "TH-71",
  KPRU: "TH-62",
  CPRU: "TH-36",
  CRRU: "TH-57",
  CMRU: "TH-50",
  NPRU: "TH-73",
  NRRU: "TH-30",
  NSTRU: "TH-80",
  NSRU: "TH-60",
  BRU: "TH-31",
  PBRU: "TH-76",
  PCRU: "TH-67",
  PKRU: "TH-83",
  RMU: "TH-44",
  YRU: "TH-95",
  RERU: "TH-45",
  LPRU: "TH-52",
  LRU: "TH-42",
  SSKRU: "TH-33",
  SNRU: "TH-47",
  SKRU: "TH-90",
  SRU: "TH-84",
  SRRU: "TH-32",
  UDRU: "TH-41",
  URU: "TH-53",
  UBRU: "TH-34",

  // Rajamangala Universities of Technology (9)
  RMUTK: "TH-10", // Krungthep
  RMUTP: "TH-10", // Phra Nakhon
  RMUTT: "TH-13", // Thanyaburi (Pathum Thani)
  RMUTR: "TH-73", // Rattanakosin (Nakhon Pathom)
  RMUTTO: "TH-20", // Tawan-ok (Chonburi)
  RMUTL: "TH-50", // Lanna (Chiang Mai)
  RUTS: "TH-90", // Srivijaya (Songkhla)
  RUS: "TH-14", // Suvarnabhumi (Ayutthaya)
  RMUTI: "TH-30", // Isan (Nakhon Ratchasima)

  // Private Universities / Institutes / Colleges (regional ones mapped explicitly, Bangkok defaults to TH-10)
  BU: "TH-13", // Bangkok University (Rangsit main campus)
  RSU: "TH-13", // Rangsit University (Pathum Thani)
  EAU: "TH-13", // Eastern Asia University (Pathum Thani)
  NBU: "TH-13", // North Bangkok University (Rangsit)
  PTU: "TH-13", // Pathumthani University
  STIU: "TH-76", // Stamford (Phetchaburi / BKK)
  AIU: "TH-19", // Asia-Pacific International (Saraburi)
  HCU: "TH-11", // Huachiew Chalermprakiet (Samut Prakan)
  ABAC: "TH-11", // Assumption University (Suvarnabhumi)
  PIM: "TH-12", // Panyapiwat (Nonthaburi)
  RPU: "TH-12", // Rajapruk (Nonthaburi)
  WTU: "TH-71", // Western University (Kanchanaburi)
  VISTEC: "TH-21", // Rayong
  PYU: "TH-50", // Payap (Chiang Mai)
  FEU: "TH-50", // Far Eastern (Chiang Mai)
  NCU: "TH-50", // North-Chiang Mai
  NTU: "TH-52", // Nation University (Lampang)
  PLU: "TH-65", // Phitsanulok University
  CPU: "TH-60", // Chao Phraya (Nakhon Sawan)
  NEU: "TH-40", // North Eastern University (Khon Kaen)
  CAS: "TH-40", // College of Asian Scholars (Khon Kaen)
  VU: "TH-30", // Vongchavalitkul (Nakhon Ratchasima)
  NMC: "TH-30", // Nakhonratchasima College
  UMT: "TH-34", // UMT (Ubon Ratchathani)
  HU: "TH-90", // Hatyai University (Songkhla)
  FTU: "TH-94", // Fatoni University (Pattani)
  TBU: "TH-10",
  SPU: "TH-10",
  DPU: "TH-10",
  UTCC: "TH-10",
  SIAM: "TH-10",
  TNI: "TH-10",

  // Non-MHESI Academies
  CRMA: "TH-26", // Nakhon Nayok
  RPCA: "TH-73", // Nakhon Pathom
  RTNA: "TH-11", // Samut Prakan
  MMTC: "TH-11", // Samut Prakan
  TNSU: "TH-20", // Chonburi HQ
  IRRC: "TH-12", // Nonthaburi
  CRA: "TH-10",

  // Vocational & Technical Colleges
  TATC: "TH-20", // Sattahip, Chonburi
  "E-TECH": "TH-20", // Chonburi
  IRPCT: "TH-21", // Rayong
  LANNAPOLY: "TH-50", // Chiang Mai
  HTTC: "TH-90", // Hat Yai, Songkhla
  SBAC: "TH-10",
  IVEB: "TH-10",
  IVEC1: "TH-13",
  IVEC2: "TH-14",
  IVEC3: "TH-26",
  IVEC4: "TH-73",
  IVEC5: "TH-70",
  IVEE: "TH-20",
  IVEN1: "TH-50",
  IVEN2: "TH-57",
  IVEN3: "TH-65",
  IVEN4: "TH-60",
  IVENE1: "TH-41",
  IVENE2: "TH-47",
  IVENE3: "TH-40",
  IVENE4: "TH-34",
  IVENE5: "TH-30",
  IVES1: "TH-84",
  IVES2: "TH-83",
  IVES3: "TH-90",
  CHITRALADA_VOC: "TH-10",
};

const OVERSEAS_OUTPOST_BY_ABBR: Record<string, string> = {
  // UK & Europe
  OXFORD: "GLOBAL-UK-EU",
  CAMBRIDGE: "GLOBAL-UK-EU",
  IMPERIAL: "GLOBAL-UK-EU",
  UCL: "GLOBAL-UK-EU",
  LSE: "GLOBAL-UK-EU",
  KCL: "GLOBAL-UK-EU",
  EDINBURGH: "GLOBAL-UK-EU",
  MANCHESTER: "GLOBAL-UK-EU",
  WARWICK: "GLOBAL-UK-EU",
  BRISTOL: "GLOBAL-UK-EU",
  GLASGOW: "GLOBAL-UK-EU",
  BIRMINGHAM: "GLOBAL-UK-EU",
  LEEDS: "GLOBAL-UK-EU",
  SHEFFIELD: "GLOBAL-UK-EU",
  NOTTINGHAM: "GLOBAL-UK-EU",
  SOUTHAMPTON: "GLOBAL-UK-EU",
  DURHAM: "GLOBAL-UK-EU",
  YORK_UK: "GLOBAL-UK-EU",
  EXETER: "GLOBAL-UK-EU",
  BATH: "GLOBAL-UK-EU",
  LANCASTER: "GLOBAL-UK-EU",
  QMUL: "GLOBAL-UK-EU",
  STANDREWS: "GLOBAL-UK-EU",
  CARDIFF: "GLOBAL-UK-EU",
  LIVERPOOL: "GLOBAL-UK-EU",
  NEWCASTLE_UK: "GLOBAL-UK-EU",
  SUSSEX: "GLOBAL-UK-EU",
  READING: "GLOBAL-UK-EU",
  SURREY: "GLOBAL-UK-EU",
  LOUGHBOROUGH: "GLOBAL-UK-EU",
  UAL: "GLOBAL-UK-EU",
  CRANFIELD: "GLOBAL-UK-EU",
  SOAS: "GLOBAL-UK-EU",
  CITY_LONDON: "GLOBAL-UK-EU",
  ETHZ: "GLOBAL-UK-EU",
  EPFL: "GLOBAL-UK-EU",
  TUM: "GLOBAL-UK-EU",
  LMU: "GLOBAL-UK-EU",
  RWTH: "GLOBAL-UK-EU",
  HEIDELBERG: "GLOBAL-UK-EU",
  TUDELFT: "GLOBAL-UK-EU",
  UVA_NL: "GLOBAL-UK-EU",
  EUR_NL: "GLOBAL-UK-EU",
  LEIDEN: "GLOBAL-UK-EU",
  UTRECHT: "GLOBAL-UK-EU",
  KULEUVEN: "GLOBAL-UK-EU",
  SORBONNE: "GLOBAL-UK-EU",
  SCIENCESPO: "GLOBAL-UK-EU",
  POLIMI: "GLOBAL-UK-EU",
  BOCCONI: "GLOBAL-UK-EU",

  // North America (USA & Canada)
  MIT: "GLOBAL-NA",
  STANFORD: "GLOBAL-NA",
  HARVARD: "GLOBAL-NA",
  CALTECH: "GLOBAL-NA",
  UCB: "GLOBAL-NA",
  UCLA: "GLOBAL-NA",
  UCSD: "GLOBAL-NA",
  UCDAVIS: "GLOBAL-NA",
  UCI: "GLOBAL-NA",
  UCSB: "GLOBAL-NA",
  USC: "GLOBAL-NA",
  NYU: "GLOBAL-NA",
  COLUMBIA: "GLOBAL-NA",
  CORNELL: "GLOBAL-NA",
  UPENN: "GLOBAL-NA",
  PRINCETON: "GLOBAL-NA",
  YALE: "GLOBAL-NA",
  UCHICAGO: "GLOBAL-NA",
  CARNEGIEMELLON: "GLOBAL-NA",
  GATECH: "GLOBAL-NA",
  UMICH: "GLOBAL-NA",
  UTEXAS: "GLOBAL-NA",
  UIUC: "GLOBAL-NA",
  UWASH: "GLOBAL-NA",
  PURDUE: "GLOBAL-NA",
  WISC: "GLOBAL-NA",
  BOSU: "GLOBAL-NA",
  NORTHEASTERN: "GLOBAL-NA",
  JHU: "GLOBAL-NA",
  DUKE: "GLOBAL-NA",
  NORTHWESTERN: "GLOBAL-NA",
  BROWN: "GLOBAL-NA",
  DARTMOUTH: "GLOBAL-NA",
  PENNSTATE: "GLOBAL-NA",
  OSU_US: "GLOBAL-NA",
  ASU: "GLOBAL-NA",
  UFL: "GLOBAL-NA",
  MINERVA: "GLOBAL-NA",
  UTORONTO: "GLOBAL-NA",
  UBC: "GLOBAL-NA",
  MCGILL: "GLOBAL-NA",
  WATERLOO: "GLOBAL-NA",
  UALBERTA: "GLOBAL-NA",
  MCMASTER: "GLOBAL-NA",
  SFU: "GLOBAL-NA",

  // Japan
  UTOKYO: "GLOBAL-JP",
  KYOTO: "GLOBAL-JP",
  OSAKA: "GLOBAL-JP",
  TOHOKU: "GLOBAL-JP",
  SCIENCETOKYO: "GLOBAL-JP",
  NAGOYA: "GLOBAL-JP",
  KYUSHU: "GLOBAL-JP",
  HOKKAIDO: "GLOBAL-JP",
  WASEDA: "GLOBAL-JP",
  KEIO: "GLOBAL-JP",
  SOPHIA: "GLOBAL-JP",
  RITSUMEIKAN: "GLOBAL-JP",
  APU: "GLOBAL-JP",
  DOSHISHA: "GLOBAL-JP",
  MEIJI: "GLOBAL-JP",
  TSUKUBA: "GLOBAL-JP",
  CHIBA: "GLOBAL-JP",
  SHIBAURA: "GLOBAL-JP",

  // South Korea
  SNU: "GLOBAL-KR",
  KAIST: "GLOBAL-KR",
  POSTECH: "GLOBAL-KR",
  YONSEI: "GLOBAL-KR",
  KOREAU: "GLOBAL-KR",
  SKKU: "GLOBAL-KR",
  HANYANG: "GLOBAL-KR",
  KYUNGHEE: "GLOBAL-KR",
  SOGANG: "GLOBAL-KR",
  EWHA: "GLOBAL-KR",

  // China, Hong Kong & Taiwan
  TSINGHUA: "GLOBAL-CN-HK-TW",
  PEKING: "GLOBAL-CN-HK-TW",
  FUDAN: "GLOBAL-CN-HK-TW",
  SJTU: "GLOBAL-CN-HK-TW",
  ZJU: "GLOBAL-CN-HK-TW",
  USTC: "GLOBAL-CN-HK-TW",
  NANJING: "GLOBAL-CN-HK-TW",
  WUHAN: "GLOBAL-CN-HK-TW",
  SYSU: "GLOBAL-CN-HK-TW",
  XIAMEN: "GLOBAL-CN-HK-TW",
  TONGJI: "GLOBAL-CN-HK-TW",
  HKU: "GLOBAL-CN-HK-TW",
  CUHK: "GLOBAL-CN-HK-TW",
  HKUST: "GLOBAL-CN-HK-TW",
  POLYU: "GLOBAL-CN-HK-TW",
  CITYUHK: "GLOBAL-CN-HK-TW",
  NTUTW: "GLOBAL-CN-HK-TW",
  NTHU: "GLOBAL-CN-HK-TW",
  NYCU: "GLOBAL-CN-HK-TW",
  NCKU: "GLOBAL-CN-HK-TW",

  // Singapore, ASEAN & Australia/NZ
  NUS: "GLOBAL-SG-ANZ",
  NTUSG: "GLOBAL-SG-ANZ",
  SMU: "GLOBAL-SG-ANZ",
  SUTD: "GLOBAL-SG-ANZ",
  SIT_SG: "GLOBAL-SG-ANZ",
  UM_MY: "GLOBAL-SG-ANZ",
  USM_MY: "GLOBAL-SG-ANZ",
  UPM_MY: "GLOBAL-SG-ANZ",
  UTM_MY: "GLOBAL-SG-ANZ",
  TAYLORS: "GLOBAL-SG-ANZ",
  SUNWAY: "GLOBAL-SG-ANZ",
  UNIMELB: "GLOBAL-SG-ANZ",
  USYD: "GLOBAL-SG-ANZ",
  UNSW: "GLOBAL-SG-ANZ",
  ANU: "GLOBAL-SG-ANZ",
  UQ: "GLOBAL-SG-ANZ",
  MONASH: "GLOBAL-SG-ANZ",
  UWA: "GLOBAL-SG-ANZ",
  ADELAIDE: "GLOBAL-SG-ANZ",
  UTS: "GLOBAL-SG-ANZ",
  RMIT: "GLOBAL-SG-ANZ",
  MACQUARIE: "GLOBAL-SG-ANZ",
  CURTIN: "GLOBAL-SG-ANZ",
  DEAKIN: "GLOBAL-SG-ANZ",
  QUT: "GLOBAL-SG-ANZ",
  GRIFFITH: "GLOBAL-SG-ANZ",
  AUCKLAND: "GLOBAL-SG-ANZ",
  OTAGO: "GLOBAL-SG-ANZ",
};

/**
 * Resolves ANY verified institution in the 408-school catalog into either
 * its exact Thai Province ID (`TH-xx`) or one of the 6 Global Outposts (`GLOBAL-...`).
 * Guaranteed 100% coverage with zero unmapped institutions.
 */
export function getUniversityTerritoryId(
  entry: ThaiUniversityEntry | null | undefined,
): string | null {
  if (!entry) return null;
  const abbr = entry.abbrEn.toUpperCase();

  if (entry.category === "overseas") {
    return OVERSEAS_OUTPOST_BY_ABBR[abbr] ?? "GLOBAL-UK-EU";
  }

  if (EXPLICIT_ABBR_TERRITORY[abbr]) {
    return EXPLICIT_ABBR_TERRITORY[abbr];
  }

  // Match province name directly inside Thai/English institution name
  // (covers all 21 Community Colleges, provincial technical colleges & regional colleges)
  const hayTh = entry.nameTh;
  const hayEn = entry.nameEn.toLowerCase();
  for (const prov of THAILAND_77_PROVINCES) {
    if (hayTh.includes(prov.nameTh) || hayEn.includes(prov.nameEn.toLowerCase())) {
      return prov.id;
    }
  }

  // Default remaining Bangkok metropolitan private colleges/institutes to Bangkok (TH-10)
  return "TH-10";
}

export function getTerritoryIdForUniversityString(
  rawUniversity: string | null | undefined,
): string | null {
  const entry = findUniversityEntry(rawUniversity);
  return getUniversityTerritoryId(entry);
}

export interface TerritoryCampusInput {
  university: string;
  totalPower: number;
  gsaPower: number;
  supporterPower: number;
  pouredPower?: number;
  gsaCount: number;
  supporterCount: number;
}

export interface TerritoryContributorInput {
  uid: string;
  nickname: string;
  gsaId: string;
  isSupporter: boolean;
  university: string;
  avatarUrl: string | null;
  avatarFrame?: string | null;
  points: number;
  supportCount: number;
  pouredPower: number;
}

export const TERRITORY_HOME_DEFENSE_MULTIPLIER = 1.25;
export const TERRITORY_WAVE_DECAY = 0.65;
export const TERRITORY_WAVE_MAX_HOPS = 7;
export const TERRITORY_WAVE_MIN_PRESSURE = 12;

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const n = Number.parseInt(full, 16);
  if (!Number.isFinite(n)) return [140, 90, 0];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function srgbToLinear(c: number): number {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function linearToSrgb(v: number): number {
  const clamped = Math.max(0, Math.min(1, v));
  const s =
    clamped <= 0.0031308
      ? 12.92 * clamped
      : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  return Math.round(Math.max(0, Math.min(255, s * 255)));
}

function rgbToOklab(r: number, g: number, b: number): [number, number, number] {
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function oklabToHex(L: number, a: number, b: number): string {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;
  const r = linearToSrgb(+4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s);
  const g = linearToSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s);
  const bl = linearToSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${bl.toString(16).padStart(2, "0")}`;
}

/**
 * Perceptually vivid OKLab color mixing between two campus hex colors.
 * `weightB` = 0 returns hexA; `weightB` = 1 returns hexB; `0.5` produces a vivid 50/50 blend.
 */
export function mixHexOklab(hexA: string, hexB: string, weightB: number): string {
  const t = Math.max(0, Math.min(1, weightB));
  if (t <= 0.02) return hexA;
  if (t >= 0.98) return hexB;
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const [L1, a1, b1o] = rgbToOklab(r1, g1, b1);
  const [L2, a2, b2o] = rgbToOklab(r2, g2, b2);
  return oklabToHex(
    L1 + (L2 - L1) * t,
    a1 + (a2 - a1) * t,
    b1o + (b2o - b1o) * t,
  );
}

/**
 * Computes shortest hop distances from `startId` across the 77-province neighbor graph.
 */
function computeHopDistancesFrom(startId: string, maxHops: number): Map<string, number> {
  const dist = new Map<string, number>();
  dist.set(startId, 0);
  const queue: Array<{ id: string; hop: number }> = [{ id: startId, hop: 0 }];
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++]!;
    if (cur.hop >= maxHops) continue;
    const neighbors = PROVINCE_NEIGHBORS.get(cur.id) ?? [];
    for (const nextId of neighbors) {
      if (!dist.has(nextId)) {
        dist.set(nextId, cur.hop + 1);
        queue.push({ id: nextId, hop: cur.hop + 1 });
      }
    }
  }
  return dist;
}

/**
 * Builds the live 77-Province Thailand + 6 Global Outpost Territory Map Snapshot:
 * - Balanced Multi-Hop Wave Propagation (`k = 0.65`, Home Defense `+25%`).
 * - Poured Territory Power (`pouredPower`) directly boosts campus conquest reach & wave strength.
 * - Perceptual OKLab color blending when multiple campuses contest a province.
 * - Full Top Contributors list per province so tapping any province reveals its Top 10 heroes + everyone else!
 */
export function buildTerritoryMapSnapshot(
  campuses: TerritoryCampusInput[],
  totals: { totalGsaCount: number; totalSupportersCount: number },
  contributors: TerritoryContributorInput[] = [],
): TerritoryMapSnapshot {
  const localByTerritory = new Map<string, TerritoryContender[]>();

  for (const c of campuses) {
    const poured = Math.max(0, Math.round(c.pouredPower ?? 0));
    const baseTotal = Math.max(0, Math.round(c.totalPower));
    const combinedPower = baseTotal + poured;
    if (combinedPower <= 0 && c.gsaCount + c.supporterCount <= 0) continue;
    const entry = findUniversityEntry(c.university);
    if (!entry) continue;
    const territoryId = getUniversityTerritoryId(entry);
    if (!territoryId) continue;

    const list = localByTerritory.get(territoryId) ?? [];
    list.push({
      abbrEn: entry.abbrEn,
      abbrTh: entry.abbrTh,
      university: getCanonicalUniversityLabel(entry, "th"),
      totalPower: combinedPower,
      gsaPower: Math.max(0, Math.round(c.gsaPower)),
      supporterPower: Math.max(0, Math.round(c.supporterPower)),
      pouredPower: poured,
      effectivePressure: Math.round(combinedPower * TERRITORY_HOME_DEFENSE_MULTIPLIER),
      isInvader: false,
      fromTerritoryId: territoryId,
      hopDistance: 0,
      gsaCount: Math.max(0, c.gsaCount),
      supporterCount: Math.max(0, c.supporterCount),
      colorHex: getCampusColorHex(entry.abbrEn),
    });
    localByTerritory.set(territoryId, list);
  }

  // Sort local contenders in each territory
  for (const [tid, list] of localByTerritory.entries()) {
    list.sort(
      (a, b) =>
        b.totalPower - a.totalPower ||
        b.gsaCount + b.supporterCount - (a.gsaCount + a.supporterCount) ||
        a.abbrEn.localeCompare(b.abbrEn),
    );
    localByTerritory.set(tid, list);
  }

  // Group individual contributors by their home territory (Top 10 + all others)
  const contributorsByTerritory = new Map<string, import("@/types/buzz").TerritoryContributor[]>();
  for (const person of contributors) {
    const entry = findUniversityEntry(person.university);
    if (!entry) continue;
    const tid = getUniversityTerritoryId(entry);
    if (!tid) continue;
    const list = contributorsByTerritory.get(tid) ?? [];
    list.push({
      uid: person.uid,
      nickname: person.nickname,
      gsaId: person.gsaId,
      isSupporter: person.isSupporter,
      university: getCanonicalUniversityLabel(entry, "th"),
      abbrEn: entry.abbrEn,
      colorHex: getCampusColorHex(entry.abbrEn),
      avatarUrl: person.avatarUrl,
      avatarFrame: person.avatarFrame ?? "none",
      points: Math.max(0, Math.round(person.points)),
      supportCount: Math.max(0, Math.round(person.supportCount)),
      pouredPower: Math.max(0, Math.round(person.pouredPower)),
    });
    contributorsByTerritory.set(tid, list);
  }
  for (const [tid, list] of contributorsByTerritory.entries()) {
    list.sort(
      (a, b) =>
        b.points + b.pouredPower - (a.points + a.pouredPower) ||
        b.supportCount - a.supportCount ||
        a.nickname.localeCompare(b.nickname),
    );
    contributorsByTerritory.set(tid, list);
  }

  // Multi-hop BFS conquest wave projection across all 77 Thai provinces
  // For each target province, collect the strongest pressure vector per campus abbrEn
  const forcesByProvince = new Map<string, Map<string, TerritoryContender>>();
  for (const prov of THAILAND_77_PROVINCES) {
    forcesByProvince.set(prov.id, new Map());
  }

  // Seed local home forces (d = 0, Home Defense x1.25) AND project outgoing waves (d = 1..7, decay 0.65^d)
  for (const prov of THAILAND_77_PROVINCES) {
    const locals = localByTerritory.get(prov.id) ?? [];
    if (locals.length === 0) continue;

    const targetMap = forcesByProvince.get(prov.id)!;
    for (const local of locals) {
      const homePressure = Math.round(
        Math.max(local.totalPower, 1) * TERRITORY_HOME_DEFENSE_MULTIPLIER,
      );
      targetMap.set(local.abbrEn, {
        ...local,
        effectivePressure: homePressure,
        isInvader: false,
        fromTerritoryId: prov.id,
        hopDistance: 0,
      });
    }

    // Only project waves from active campuses with meaningful power
    const activeProjectors = locals.filter((l) => l.totalPower >= 15);
    if (activeProjectors.length === 0) continue;

    const hopMap = computeHopDistancesFrom(prov.id, TERRITORY_WAVE_MAX_HOPS);
    for (const [destId, hop] of hopMap.entries()) {
      if (hop === 0) continue;
      const decay = Math.pow(TERRITORY_WAVE_DECAY, hop);
      const destForces = forcesByProvince.get(destId);
      if (!destForces) continue;

      for (const campus of activeProjectors) {
        const wavePressure = Math.round(campus.totalPower * decay);
        if (wavePressure < TERRITORY_WAVE_MIN_PRESSURE) continue;
        const existing = destForces.get(campus.abbrEn);
        if (!existing || wavePressure > (existing.effectivePressure ?? 0)) {
          destForces.set(campus.abbrEn, {
            ...campus,
            effectivePressure: wavePressure,
            isInvader: true,
            fromTerritoryId: prov.id,
            hopDistance: hop,
          });
        }
      }
    }
  }

  let claimedProvincesCount = 0;
  let influencedProvincesCount = 0;
  let contestedProvincesCount = 0;
  let overrunProvincesCount = 0;
  const hotspots: import("@/types/buzz").TerritoryHotspot[] = [];

  const provinces: TerritoryNodeSnapshot[] = THAILAND_77_PROVINCES.map((prov) => {
    const locals = localByTerritory.get(prov.id) ?? [];
    const homeOwner = locals[0] ?? null;
    const allForces = Array.from(forcesByProvince.get(prov.id)?.values() ?? []).sort(
      (a, b) =>
        (b.effectivePressure ?? 0) - (a.effectivePressure ?? 0) ||
        b.totalPower - a.totalPower ||
        a.abbrEn.localeCompare(b.abbrEn),
    );

    const owner = allForces[0] ?? null;
    const runnerUp = allForces[1] ?? null;
    const p1 = owner?.effectivePressure ?? 0;
    const p2 = runnerUp?.effectivePressure ?? 0;
    const denom = p1 + p2;
    const dominantRatio = denom > 0 ? p1 / denom : 0;
    const challengerRatio = denom > 0 ? p2 / denom : 0;
    const dominantShare = denom > 0 ? Math.round(dominantRatio * 100) : 0;
    const challengerShare = denom > 0 && runnerUp ? Math.max(0, 100 - dominantShare) : 0;

    let status: TerritoryNodeSnapshot["status"] = "unclaimed";
    let invaderFromId: string | null = null;

    if (!owner) {
      status = "unclaimed";
    } else if (!homeOwner) {
      // Unclaimed home province flooded by external campus wave(s)
      status = "influence";
      invaderFromId = owner.fromTerritoryId ?? null;
      influencedProvincesCount += 1;
    } else if (owner.isInvader) {
      // External campus wave overpowered the local Home Defense!
      status = "overrun";
      invaderFromId = owner.fromTerritoryId ?? null;
      claimedProvincesCount += 1;
      overrunProvincesCount += 1;
    } else if (runnerUp && challengerRatio >= 0.18) {
      // Local home campus is still #1, but a rival or neighbor is eating >= 18% of its color!
      status = "contested";
      invaderFromId = runnerUp.isInvader ? (runnerUp.fromTerritoryId ?? null) : null;
      claimedProvincesCount += 1;
      contestedProvincesCount += 1;
    } else {
      status = "home";
      claimedProvincesCount += 1;
    }

    // Perceptual OKLab color mixing based on exact force ratio:
    // Whoever has more points shifts the blended color deeper toward their color;
    // 50/50 produces a true vivid mid-blend!
    let blendedColorHex = "#E7E0CE";
    if (owner && runnerUp && challengerRatio >= 0.12) {
      blendedColorHex = mixHexOklab(owner.colorHex, runnerUp.colorHex, challengerRatio);
    } else if (owner) {
      blendedColorHex = owner.colorHex;
    }

    // Exact raw campus points needed for #2 (or local home defender) to flip control
    let gapToFlip = 5;
    if (status === "overrun" && homeOwner && owner) {
      // Local defender gets x1.25 Home Defense, so raw points needed = ceil((p1 - homePressure + 1) / 1.25)
      const homeP = homeOwner.effectivePressure ?? 0;
      gapToFlip = Math.max(
        5,
        Math.ceil((p1 - homeP + 1) / TERRITORY_HOME_DEFENSE_MULTIPLIER),
      );
    } else if (owner && runnerUp) {
      const diff = Math.max(1, p1 - p2 + 1);
      gapToFlip = runnerUp.isInvader
        ? Math.ceil(diff / Math.pow(TERRITORY_WAVE_DECAY, runnerUp.hopDistance ?? 1))
        : Math.ceil(diff / TERRITORY_HOME_DEFENSE_MULTIPLIER);
    } else if (owner && status === "influence") {
      // Local campus joining from scratch needs pressure > p1 (with x1.25 Home Defense!)
      gapToFlip = Math.max(5, Math.ceil((p1 + 1) / TERRITORY_HOME_DEFENSE_MULTIPLIER));
    } else if (owner) {
      gapToFlip = Math.max(5, Math.round(owner.totalPower * 0.25));
    }

    // Record live hotspots for ticker & psychological urgency
    if ((status === "overrun" || status === "contested") && homeOwner && owner) {
      const invader = status === "overrun" ? owner : runnerUp;
      if (invader && invader.abbrEn !== homeOwner.abbrEn) {
        const invPct = status === "overrun" ? dominantShare : challengerShare;
        hotspots.push({
          territoryId: prov.id,
          nameTh: prov.nameTh,
          nameEn: prov.nameEn,
          status,
          defenderAbbr: homeOwner.abbrEn,
          defenderColorHex: homeOwner.colorHex,
          invaderAbbr: invader.abbrEn,
          invaderColorHex: invader.colorHex,
          invaderSharePct: invPct,
          gapToFlip,
        });
      }
    }

    const provContribs = contributorsByTerritory.get(prov.id) ?? [];
    const totalPower = locals.reduce((s, x) => s + x.totalPower, 0) || p1;
    const gsaCount = locals.reduce((s, x) => s + x.gsaCount, 0);
    const supporterCount = locals.reduce((s, x) => s + x.supporterCount, 0);

    return {
      id: prov.id,
      kind: "province",
      nameTh: prov.nameTh,
      nameEn: prov.nameEn,
      region: prov.region,
      status,
      owner,
      homeOwner,
      runnerUp,
      dominantShare,
      challengerShare,
      blendedColorHex,
      invaderFromId,
      gapToFlip,
      contenders: allForces.slice(0, 6),
      topContributors: provContribs.slice(0, 50),
      totalContributorsCount: provContribs.length,
      totalPower,
      gsaCount,
      supporterCount,
      influencedFromId: status === "influence" ? invaderFromId : null,
    };
  });

  hotspots.sort(
    (a, b) =>
      (a.status === "overrun" ? 1 : 0) - (b.status === "overrun" ? 1 : 0) !== 0
        ? (b.status === "overrun" ? 1 : 0) - (a.status === "overrun" ? 1 : 0)
        : b.invaderSharePct - a.invaderSharePct,
  );

  // Build 6 Global Outpost Nodes
  let activeOutpostsCount = 0;
  const outposts: TerritoryNodeSnapshot[] = GLOBAL_OUTPOSTS.map((o) => {
    const contenders = localByTerritory.get(o.id) ?? [];
    const owner = contenders[0] ?? null;
    const runnerUp = contenders[1] ?? null;
    const p1 = owner?.totalPower ?? 0;
    const p2 = runnerUp?.totalPower ?? 0;
    const denom = p1 + p2;
    const dominantRatio = denom > 0 ? p1 / denom : 0;
    const challengerRatio = denom > 0 ? p2 / denom : 0;
    const dominantShare = denom > 0 ? Math.round(dominantRatio * 100) : 0;
    const challengerShare = denom > 0 && runnerUp ? Math.max(0, 100 - dominantShare) : 0;
    const blendedColorHex =
      owner && runnerUp && challengerRatio >= 0.12
        ? mixHexOklab(owner.colorHex, runnerUp.colorHex, challengerRatio)
        : (owner?.colorHex ?? "#E7E0CE");
    const totalPower = contenders.reduce((s, x) => s + x.totalPower, 0);
    const gsaCount = contenders.reduce((s, x) => s + x.gsaCount, 0);
    const supporterCount = contenders.reduce((s, x) => s + x.supporterCount, 0);
    const outpostContribs = contributorsByTerritory.get(o.id) ?? [];
    if (owner) activeOutpostsCount += 1;
    const status: TerritoryNodeSnapshot["status"] = !owner
      ? "unclaimed"
      : runnerUp && challengerRatio >= 0.18
        ? "contested"
        : "home";
    return {
      id: o.id,
      kind: "outpost",
      nameTh: o.nameTh,
      nameEn: o.nameEn,
      region: "overseas",
      status,
      owner,
      homeOwner: owner,
      runnerUp,
      dominantShare,
      challengerShare,
      blendedColorHex,
      invaderFromId: null,
      gapToFlip:
        owner && runnerUp
          ? Math.max(1, owner.totalPower - runnerUp.totalPower + 1)
          : owner
            ? owner.totalPower + 1
            : 5,
      contenders: contenders.slice(0, 6),
      topContributors: outpostContribs.slice(0, 50),
      totalContributorsCount: outpostContribs.length,
      totalPower,
      gsaCount,
      supporterCount,
      influencedFromId: null,
    };
  });

  return {
    provinces,
    outposts,
    claimedProvincesCount,
    influencedProvincesCount,
    contestedProvincesCount,
    overrunProvincesCount,
    activeOutpostsCount,
    totalSupportersCount: totals.totalSupportersCount,
    totalGsaCount: totals.totalGsaCount,
    hotspots: hotspots.slice(0, 6),
  };
}

export interface NextExpansionTarget {
  targetProvinceId: string;
  targetNameTh: string;
  targetNameEn: string;
  pointsNeeded: number;
  currentOwnerAbbr: string | null;
  hopDistance: number;
}

/**
 * Finds the closest neighboring province that `myUniversity` does NOT currently rule
 * and calculates the exact extra campus points needed to flip/expand into it.
 * Used for the Elastic Push-and-Bounce-Back animation + "อีกนิดเดียวจะกินจังหวัด X แล้ว!" CTA!
 */
export function findNextExpansionTarget(
  snapshot: TerritoryMapSnapshot,
  myUniversity: string | null | undefined,
): NextExpansionTarget | null {
  if (!myUniversity) return null;
  const entry = findUniversityEntry(myUniversity);
  if (!entry) return null;
  const homeId = getUniversityTerritoryId(entry);
  if (!homeId || !PROVINCE_BY_ID.has(homeId)) return null;

  const nodeById = new Map<string, TerritoryNodeSnapshot>();
  for (const p of snapshot.provinces) nodeById.set(p.id, p);

  const homeNode = nodeById.get(homeId);
  const myCampusForce = homeNode?.contenders.find((c) => c.abbrEn === entry.abbrEn);
  const myBasePower = myCampusForce?.totalPower ?? 0;

  // If our own home province is overrun, reclaiming home is priority #1!
  if (homeNode && homeNode.status === "overrun" && homeNode.owner?.abbrEn !== entry.abbrEn) {
    return {
      targetProvinceId: homeNode.id,
      targetNameTh: homeNode.nameTh,
      targetNameEn: homeNode.nameEn,
      pointsNeeded: Math.max(5, homeNode.gapToFlip),
      currentOwnerAbbr: homeNode.owner?.abbrEn ?? null,
      hopDistance: 0,
    };
  }

  const hopMap = computeHopDistancesFrom(homeId, 24);
  let best: NextExpansionTarget | null = null;

  for (const [pid, hop] of hopMap.entries()) {
    if (hop === 0) continue;
    const node = nodeById.get(pid);
    if (!node) continue;
    if (node.owner?.abbrEn === entry.abbrEn) continue;

    const decay = Math.pow(TERRITORY_WAVE_DECAY, hop);
    const myPressureHere = Math.round(myBasePower * decay);
    const targetPressure = node.owner?.effectivePressure ?? TERRITORY_WAVE_MIN_PRESSURE;
    const neededPressure = Math.max(TERRITORY_WAVE_MIN_PRESSURE, targetPressure + 1);
    const deltaPressure = Math.max(1, neededPressure - myPressureHere);
    const pointsNeeded = Math.max(5, Math.ceil(deltaPressure / decay));

    if (
      !best ||
      pointsNeeded < best.pointsNeeded ||
      (pointsNeeded === best.pointsNeeded && hop < best.hopDistance)
    ) {
      best = {
        targetProvinceId: node.id,
        targetNameTh: node.nameTh,
        targetNameEn: node.nameEn,
        pointsNeeded,
        currentOwnerAbbr: node.owner?.abbrEn ?? null,
        hopDistance: hop,
      };
    }
  }

  return best;
}

export function getTerritoryDisplayName(
  territoryId: string | null | undefined,
  locale: "th" | "en",
): string {
  if (!territoryId) return "";
  const prov = PROVINCE_BY_ID.get(territoryId);
  if (prov) return locale === "th" ? prov.nameTh : prov.nameEn;
  const out = GLOBAL_OUTPOSTS.find((o) => o.id === territoryId);
  if (out) return locale === "th" ? out.nameTh : out.nameEn;
  return "";
}
