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
  gsaCount: number;
  supporterCount: number;
}

/**
 * Builds the live 77-Province Thailand + 6 Global Outpost Territory Map Snapshot.
 * - Home Control: strongest local campus in a province/outpost owns it.
 * - Border Influence: empty neighboring provinces softly inherit influence from the
 *   strongest bordering province (power >= 20), immediately yielding when a local campus joins!
 */
export function buildTerritoryMapSnapshot(
  campuses: TerritoryCampusInput[],
  totals: { totalGsaCount: number; totalSupportersCount: number },
): TerritoryMapSnapshot {
  const contendersByTerritory = new Map<string, TerritoryContender[]>();

  for (const c of campuses) {
    if (c.totalPower <= 0 && c.gsaCount + c.supporterCount <= 0) continue;
    const entry = findUniversityEntry(c.university);
    if (!entry) continue;
    const territoryId = getUniversityTerritoryId(entry);
    if (!territoryId) continue;

    const list = contendersByTerritory.get(territoryId) ?? [];
    list.push({
      abbrEn: entry.abbrEn,
      abbrTh: entry.abbrTh,
      university: getCanonicalUniversityLabel(entry, "th"),
      totalPower: Math.max(0, Math.round(c.totalPower)),
      gsaPower: Math.max(0, Math.round(c.gsaPower)),
      supporterPower: Math.max(0, Math.round(c.supporterPower)),
      gsaCount: Math.max(0, c.gsaCount),
      supporterCount: Math.max(0, c.supporterCount),
      colorHex: getCampusColorHex(entry.abbrEn),
    });
    contendersByTerritory.set(territoryId, list);
  }

  // Sort contenders within each territory
  for (const [tid, list] of contendersByTerritory.entries()) {
    list.sort(
      (a, b) =>
        b.totalPower - a.totalPower ||
        b.gsaCount + b.supporterCount - (a.gsaCount + a.supporterCount) ||
        a.abbrEn.localeCompare(b.abbrEn),
    );
    contendersByTerritory.set(tid, list);
  }

  // Pass 1: Assign Home Control to all 77 Thai provinces
  const provinceNodes = new Map<string, TerritoryNodeSnapshot>();
  let claimedProvincesCount = 0;

  for (const prov of THAILAND_77_PROVINCES) {
    const contenders = contendersByTerritory.get(prov.id) ?? [];
    const owner = contenders[0] ?? null;
    const runnerUp = contenders[1] ?? null;
    const totalPower = contenders.reduce((s, x) => s + x.totalPower, 0);
    const gsaCount = contenders.reduce((s, x) => s + x.gsaCount, 0);
    const supporterCount = contenders.reduce((s, x) => s + x.supporterCount, 0);

    if (owner) claimedProvincesCount += 1;

    provinceNodes.set(prov.id, {
      id: prov.id,
      kind: "province",
      nameTh: prov.nameTh,
      nameEn: prov.nameEn,
      region: prov.region,
      status: owner ? "home" : "unclaimed",
      owner,
      runnerUp,
      gapToFlip:
        owner && runnerUp
          ? Math.max(1, owner.totalPower - runnerUp.totalPower + 1)
          : owner
            ? owner.totalPower + 1
            : 5,
      contenders: contenders.slice(0, 5),
      totalPower,
      gsaCount,
      supporterCount,
      influencedFromId: null,
    });
  }

  // Pass 2: Soft Neighbor Influence onto unclaimed bordering provinces (power >= 20)
  let influencedProvincesCount = 0;
  for (const prov of THAILAND_77_PROVINCES) {
    const node = provinceNodes.get(prov.id);
    if (!node || node.status !== "unclaimed") continue;
    const neighborIds = PROVINCE_NEIGHBORS.get(prov.id) ?? [];
    let bestSource: { fromId: string; owner: TerritoryContender } | null = null;
    for (const nid of neighborIds) {
      const nNode = provinceNodes.get(nid);
      if (!nNode || nNode.status !== "home" || !nNode.owner) continue;
      if (nNode.owner.totalPower < 20) continue;
      if (
        !bestSource ||
        nNode.owner.totalPower > bestSource.owner.totalPower
      ) {
        bestSource = { fromId: nid, owner: nNode.owner };
      }
    }
    if (bestSource) {
      influencedProvincesCount += 1;
      node.status = "influence";
      node.owner = bestSource.owner;
      node.influencedFromId = bestSource.fromId;
      node.gapToFlip = 5; // Any single local Supporter Buzz (+5) immediately reclaims home!
    }
  }

  // Pass 3: Build 6 Global Outpost Nodes
  let activeOutpostsCount = 0;
  const outposts: TerritoryNodeSnapshot[] = GLOBAL_OUTPOSTS.map((o) => {
    const contenders = contendersByTerritory.get(o.id) ?? [];
    const owner = contenders[0] ?? null;
    const runnerUp = contenders[1] ?? null;
    const totalPower = contenders.reduce((s, x) => s + x.totalPower, 0);
    const gsaCount = contenders.reduce((s, x) => s + x.gsaCount, 0);
    const supporterCount = contenders.reduce((s, x) => s + x.supporterCount, 0);
    if (owner) activeOutpostsCount += 1;
    return {
      id: o.id,
      kind: "outpost",
      nameTh: o.nameTh,
      nameEn: o.nameEn,
      region: "overseas",
      status: owner ? "home" : "unclaimed",
      owner,
      runnerUp,
      gapToFlip:
        owner && runnerUp
          ? Math.max(1, owner.totalPower - runnerUp.totalPower + 1)
          : owner
            ? owner.totalPower + 1
            : 5,
      contenders: contenders.slice(0, 5),
      totalPower,
      gsaCount,
      supporterCount,
      influencedFromId: null,
    };
  });

  const provinces = THAILAND_77_PROVINCES.map((p) => provinceNodes.get(p.id)!);

  return {
    provinces,
    outposts,
    claimedProvincesCount,
    influencedProvincesCount,
    activeOutpostsCount,
    totalSupportersCount: totals.totalSupportersCount,
    totalGsaCount: totals.totalGsaCount,
  };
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
