export type ThailandRegion =
  | "north"
  | "northeast"
  | "central"
  | "east"
  | "west"
  | "south"
  | "overseas";

export interface ThailandProvinceDef {
  id: string;
  nameTh: string;
  nameEn: string;
  shortTh: string;
  region: Exclude<ThailandRegion, "overseas">;
  col: number;
  row: number;
}

export interface GlobalOutpostDef {
  id: string;
  nameTh: string;
  nameEn: string;
  shortLabel: string;
  region: "overseas";
  /** Anchor coordinates on the SVG canvas for airline arc visualization */
  anchorX: number;
  anchorY: number;
}

/**
 * All 77 provinces of Thailand laid out on a collision-free odd-r hex cartogram
 * preserving Thailand's iconic geographic silhouette (North, Isan plateau, Central plains,
 * Eastern seaboard, Gulf of Thailand water gap, and Southern peninsula).
 */
export const THAILAND_77_PROVINCES: readonly ThailandProvinceDef[] = [
  // ── North & Upper Central (17) ──────────────────────────────────────────────
  { id: "TH-58", nameTh: "แม่ฮ่องสอน", nameEn: "Mae Hong Son", shortTh: "มส", region: "north", col: 2, row: 0 },
  { id: "TH-50", nameTh: "เชียงใหม่", nameEn: "Chiang Mai", shortTh: "ชม", region: "north", col: 3, row: 0 },
  { id: "TH-57", nameTh: "เชียงราย", nameEn: "Chiang Rai", shortTh: "ชร", region: "north", col: 4, row: 0 },

  { id: "TH-51", nameTh: "ลำพูน", nameEn: "Lamphun", shortTh: "ลพ", region: "north", col: 2, row: 1 },
  { id: "TH-52", nameTh: "ลำปาง", nameEn: "Lampang", shortTh: "ลป", region: "north", col: 3, row: 1 },
  { id: "TH-56", nameTh: "พะเยา", nameEn: "Phayao", shortTh: "พย", region: "north", col: 4, row: 1 },
  { id: "TH-55", nameTh: "น่าน", nameEn: "Nan", shortTh: "นน", region: "north", col: 5, row: 1 },

  { id: "TH-63", nameTh: "ตาก", nameEn: "Tak", shortTh: "ตก", region: "west", col: 2, row: 2 },
  { id: "TH-64", nameTh: "สุโขทัย", nameEn: "Sukhothai", shortTh: "สท", region: "north", col: 3, row: 2 },
  { id: "TH-54", nameTh: "แพร่", nameEn: "Phrae", shortTh: "พร", region: "north", col: 4, row: 2 },
  { id: "TH-53", nameTh: "อุตรดิตถ์", nameEn: "Uttaradit", shortTh: "อต", region: "north", col: 5, row: 2 },

  { id: "TH-62", nameTh: "กำแพงเพชร", nameEn: "Kamphaeng Phet", shortTh: "กพ", region: "central", col: 2, row: 3 },
  { id: "TH-65", nameTh: "พิษณุโลก", nameEn: "Phitsanulok", shortTh: "พล", region: "central", col: 3, row: 3 },
  { id: "TH-66", nameTh: "พิจิตร", nameEn: "Phichit", shortTh: "พจ", region: "central", col: 4, row: 3 },
  { id: "TH-67", nameTh: "เพชรบูรณ์", nameEn: "Phetchabun", shortTh: "พช", region: "central", col: 5, row: 3 },

  { id: "TH-60", nameTh: "นครสวรรค์", nameEn: "Nakhon Sawan", shortTh: "นว", region: "central", col: 2, row: 4 },
  { id: "TH-61", nameTh: "อุทัยธานี", nameEn: "Uthai Thani", shortTh: "อน", region: "central", col: 3, row: 4 },
  { id: "TH-18", nameTh: "ชัยนาท", nameEn: "Chai Nat", shortTh: "ชน", region: "central", col: 4, row: 4 },
  { id: "TH-16", nameTh: "ลพบุรี", nameEn: "Lopburi", shortTh: "ลบ", region: "central", col: 5, row: 4 },

  // ── Northeast / Isan (20) ───────────────────────────────────────────────────
  { id: "TH-42", nameTh: "เลย", nameEn: "Loei", shortTh: "ลย", region: "northeast", col: 6, row: 2 },
  { id: "TH-43", nameTh: "หนองคาย", nameEn: "Nong Khai", shortTh: "นค", region: "northeast", col: 7, row: 2 },
  { id: "TH-38", nameTh: "บึงกาฬ", nameEn: "Bueng Kan", shortTh: "บก", region: "northeast", col: 8, row: 2 },

  { id: "TH-39", nameTh: "หนองบัวลำภู", nameEn: "Nong Bua Lamphu", shortTh: "นภ", region: "northeast", col: 6, row: 3 },
  { id: "TH-41", nameTh: "อุดรธานี", nameEn: "Udon Thani", shortTh: "อด", region: "northeast", col: 7, row: 3 },
  { id: "TH-47", nameTh: "สกลนคร", nameEn: "Sakon Nakhon", shortTh: "สน", region: "northeast", col: 8, row: 3 },
  { id: "TH-48", nameTh: "นครพนม", nameEn: "Nakhon Phanom", shortTh: "นพ", region: "northeast", col: 9, row: 3 },

  { id: "TH-36", nameTh: "ชัยภูมิ", nameEn: "Chaiyaphum", shortTh: "ชย", region: "northeast", col: 6, row: 4 },
  { id: "TH-40", nameTh: "ขอนแก่น", nameEn: "Khon Kaen", shortTh: "ขก", region: "northeast", col: 7, row: 4 },
  { id: "TH-46", nameTh: "กาฬสินธุ์", nameEn: "Kalasin", shortTh: "กส", region: "northeast", col: 8, row: 4 },
  { id: "TH-49", nameTh: "มุกดาหาร", nameEn: "Mukdahan", shortTh: "มห", region: "northeast", col: 9, row: 4 },

  { id: "TH-30", nameTh: "นครราชสีมา", nameEn: "Nakhon Ratchasima", shortTh: "นม", region: "northeast", col: 6, row: 5 },
  { id: "TH-44", nameTh: "มหาสารคาม", nameEn: "Maha Sarakham", shortTh: "มค", region: "northeast", col: 7, row: 5 },
  { id: "TH-45", nameTh: "ร้อยเอ็ด", nameEn: "Roi Et", shortTh: "รอ", region: "northeast", col: 8, row: 5 },
  { id: "TH-35", nameTh: "ยโสธร", nameEn: "Yasothon", shortTh: "ยส", region: "northeast", col: 9, row: 5 },
  { id: "TH-37", nameTh: "อำนาจเจริญ", nameEn: "Amnat Charoen", shortTh: "อจ", region: "northeast", col: 10, row: 5 },

  { id: "TH-31", nameTh: "บุรีรัมย์", nameEn: "Buriram", shortTh: "บร", region: "northeast", col: 6, row: 6 },
  { id: "TH-32", nameTh: "สุรินทร์", nameEn: "Surin", shortTh: "สร", region: "northeast", col: 7, row: 6 },
  { id: "TH-33", nameTh: "ศรีสะเกษ", nameEn: "Sisaket", shortTh: "ศก", region: "northeast", col: 8, row: 6 },
  { id: "TH-34", nameTh: "อุบลราชธานี", nameEn: "Ubon Ratchathani", shortTh: "อบ", region: "northeast", col: 9, row: 6 },

  // ── Central, Bangkok Metro & West (17) ──────────────────────────────────────
  { id: "TH-71", nameTh: "กาญจนบุรี", nameEn: "Kanchanaburi", shortTh: "กจ", region: "west", col: 1, row: 5 },
  { id: "TH-72", nameTh: "สุพรรณบุรี", nameEn: "Suphan Buri", shortTh: "สพ", region: "central", col: 2, row: 5 },
  { id: "TH-17", nameTh: "สิงห์บุรี", nameEn: "Sing Buri", shortTh: "สห", region: "central", col: 3, row: 5 },
  { id: "TH-15", nameTh: "อ่างทอง", nameEn: "Ang Thong", shortTh: "อท", region: "central", col: 4, row: 5 },
  { id: "TH-19", nameTh: "สระบุรี", nameEn: "Saraburi", shortTh: "สบ", region: "central", col: 5, row: 5 },

  { id: "TH-70", nameTh: "ราชบุรี", nameEn: "Ratchaburi", shortTh: "รบ", region: "west", col: 1, row: 6 },
  { id: "TH-73", nameTh: "นครปฐม", nameEn: "Nakhon Pathom", shortTh: "นฐ", region: "central", col: 2, row: 6 },
  { id: "TH-14", nameTh: "พระนครศรีอยุธยา", nameEn: "Ayutthaya", shortTh: "อย", region: "central", col: 3, row: 6 },
  { id: "TH-13", nameTh: "ปทุมธานี", nameEn: "Pathum Thani", shortTh: "ปท", region: "central", col: 4, row: 6 },
  { id: "TH-26", nameTh: "นครนายก", nameEn: "Nakhon Nayok", shortTh: "นย", region: "central", col: 5, row: 6 },

  { id: "TH-76", nameTh: "เพชรบุรี", nameEn: "Phetchaburi", shortTh: "พบ", region: "west", col: 1, row: 7 },
  { id: "TH-75", nameTh: "สมุทรสงคราม", nameEn: "Samut Songkhram", shortTh: "สส", region: "central", col: 2, row: 7 },
  { id: "TH-74", nameTh: "สมุทรสาคร", nameEn: "Samut Sakhon", shortTh: "สค", region: "central", col: 3, row: 7 },
  { id: "TH-12", nameTh: "นนทบุรี", nameEn: "Nonthaburi", shortTh: "นบ", region: "central", col: 4, row: 7 },
  { id: "TH-10", nameTh: "กรุงเทพมหานคร", nameEn: "Bangkok", shortTh: "กทม", region: "central", col: 5, row: 7 },

  { id: "TH-77", nameTh: "ประจวบคีรีขันธ์", nameEn: "Prachuap Khiri Khan", shortTh: "ปข", region: "west", col: 1, row: 8 },
  { id: "TH-11", nameTh: "สมุทรปราการ", nameEn: "Samut Prakan", shortTh: "สป", region: "central", col: 4, row: 8 },

  // ── East (7) ────────────────────────────────────────────────────────────────
  { id: "TH-25", nameTh: "ปราจีนบุรี", nameEn: "Prachin Buri", shortTh: "ปจ", region: "east", col: 6, row: 7 },
  { id: "TH-27", nameTh: "สระแก้ว", nameEn: "Sa Kaeo", shortTh: "สก", region: "east", col: 7, row: 7 },
  { id: "TH-24", nameTh: "ฉะเชิงเทรา", nameEn: "Chachoengsao", shortTh: "ฉช", region: "east", col: 5, row: 8 },
  { id: "TH-20", nameTh: "ชลบุรี", nameEn: "Chonburi", shortTh: "ชบ", region: "east", col: 6, row: 8 },
  { id: "TH-22", nameTh: "จันทบุรี", nameEn: "Chanthaburi", shortTh: "จบ", region: "east", col: 7, row: 8 },
  { id: "TH-21", nameTh: "ระยอง", nameEn: "Rayong", shortTh: "รย", region: "east", col: 6, row: 9 },
  { id: "TH-23", nameTh: "ตราด", nameEn: "Trat", shortTh: "ตร", region: "east", col: 7, row: 9 },

  // ── South (14) ──────────────────────────────────────────────────────────────
  { id: "TH-86", nameTh: "ชุมพร", nameEn: "Chumphon", shortTh: "ชพ", region: "south", col: 2, row: 9 },
  { id: "TH-85", nameTh: "ระนอง", nameEn: "Ranong", shortTh: "รน", region: "south", col: 1, row: 10 },
  { id: "TH-84", nameTh: "สุราษฎร์ธานี", nameEn: "Surat Thani", shortTh: "สฎ", region: "south", col: 2, row: 10 },

  { id: "TH-82", nameTh: "พังงา", nameEn: "Phang Nga", shortTh: "พง", region: "south", col: 1, row: 11 },
  { id: "TH-81", nameTh: "กระบี่", nameEn: "Krabi", shortTh: "กบ", region: "south", col: 2, row: 11 },
  { id: "TH-80", nameTh: "นครศรีธรรมราช", nameEn: "Nakhon Si Thammarat", shortTh: "นศ", region: "south", col: 3, row: 11 },

  { id: "TH-83", nameTh: "ภูเก็ต", nameEn: "Phuket", shortTh: "ภก", region: "south", col: 1, row: 12 },
  { id: "TH-92", nameTh: "ตรัง", nameEn: "Trang", shortTh: "ตง", region: "south", col: 2, row: 12 },
  { id: "TH-93", nameTh: "พัทลุง", nameEn: "Phatthalung", shortTh: "พท", region: "south", col: 3, row: 12 },

  { id: "TH-91", nameTh: "สตูล", nameEn: "Satun", shortTh: "สต", region: "south", col: 2, row: 13 },
  { id: "TH-90", nameTh: "สงขลา", nameEn: "Songkhla", shortTh: "สข", region: "south", col: 3, row: 13 },

  { id: "TH-94", nameTh: "ปัตตานี", nameEn: "Pattani", shortTh: "ปน", region: "south", col: 3, row: 14 },
  { id: "TH-96", nameTh: "นราธิวาส", nameEn: "Narathiwat", shortTh: "นธ", region: "south", col: 4, row: 14 },
  { id: "TH-95", nameTh: "ยะลา", nameEn: "Yala", shortTh: "ยล", region: "south", col: 3, row: 15 },
] as const;

/**
 * 6 Global Outpost zones orbiting Thailand so overseas Thai GSAs and supporters
 * have full visual territory representation & flight-arc presence.
 */
export const GLOBAL_OUTPOSTS: readonly GlobalOutpostDef[] = [
  {
    id: "GLOBAL-UK-EU",
    nameTh: "สหราชอาณาจักร & ยุโรป",
    nameEn: "UK & Europe",
    shortLabel: "UK · EU",
    region: "overseas",
    anchorX: 74,
    anchorY: 108,
  },
  {
    id: "GLOBAL-NA",
    nameTh: "สหรัฐอเมริกา & แคนาดา",
    nameEn: "North America",
    shortLabel: "US · CA",
    region: "overseas",
    anchorX: 74,
    anchorY: 224,
  },
  {
    id: "GLOBAL-CN-HK-TW",
    nameTh: "จีน · ฮ่องกง · ไต้หวัน",
    nameEn: "China, HK & Taiwan",
    shortLabel: "CN · HK · TW",
    region: "overseas",
    anchorX: 468,
    anchorY: 66,
  },
  {
    id: "GLOBAL-KR",
    nameTh: "เกาหลีใต้",
    nameEn: "South Korea",
    shortLabel: "KOREA",
    region: "overseas",
    anchorX: 526,
    anchorY: 154,
  },
  {
    id: "GLOBAL-JP",
    nameTh: "ญี่ปุ่น",
    nameEn: "Japan",
    shortLabel: "JAPAN",
    region: "overseas",
    anchorX: 526,
    anchorY: 256,
  },
  {
    id: "GLOBAL-SG-ANZ",
    nameTh: "สิงคโปร์ · อาเซียน · ออสเตรเลีย",
    nameEn: "SG, ASEAN & ANZ",
    shortLabel: "SG · ANZ",
    region: "overseas",
    anchorX: 446,
    anchorY: 540,
  },
] as const;

export const PROVINCE_BY_ID = new Map<string, ThailandProvinceDef>(
  THAILAND_77_PROVINCES.map((p) => [p.id, p]),
);

export const OUTPOST_BY_ID = new Map<string, GlobalOutpostDef>(
  GLOBAL_OUTPOSTS.map((o) => [o.id, o]),
);

/**
 * Computes symmetric hex-grid neighbor province IDs using odd-r offset coordinates.
 */
export const PROVINCE_NEIGHBORS: ReadonlyMap<string, readonly string[]> = (() => {
  const byCoord = new Map<string, string>();
  for (const p of THAILAND_77_PROVINCES) {
    byCoord.set(`${p.col},${p.row}`, p.id);
  }
  const map = new Map<string, string[]>();
  for (const p of THAILAND_77_PROVINCES) {
    const isOdd = p.row % 2 === 1;
    const deltas = isOdd
      ? [
          [-1, 0],
          [1, 0],
          [0, -1],
          [1, -1],
          [0, 1],
          [1, 1],
        ]
      : [
          [-1, 0],
          [1, 0],
          [-1, -1],
          [0, -1],
          [-1, 1],
          [0, 1],
        ];
    const neighbors: string[] = [];
    for (const [dc, dr] of deltas) {
      const nid = byCoord.get(`${p.col + dc},${p.row + dr}`);
      if (nid) neighbors.push(nid);
    }
    map.set(p.id, neighbors);
  }
  // Ensure the real-world Isthmus of Kra land bridge connects West <-> South (all 77 provinces in 1 graph)
  const linkSymmetric = (a: string, b: string) => {
    const la = map.get(a);
    const lb = map.get(b);
    if (la && !la.includes(b)) la.push(b);
    if (lb && !lb.includes(a)) lb.push(a);
  };
  linkSymmetric("TH-77", "TH-86");
  return map;
})();

export const THAILAND_REGION_LABELS: Record<
  ThailandRegion,
  { th: string; en: string }
> = {
  north: { th: "ภาคเหนือ", en: "North" },
  northeast: { th: "ภาคอีสาน", en: "Northeast" },
  central: { th: "ภาคกลาง & กทม.", en: "Central & BKK" },
  east: { th: "ภาคตะวันออก", en: "East" },
  west: { th: "ภาคตะวันตก", en: "West" },
  south: { th: "ภาคใต้", en: "South" },
  overseas: { th: "ฐานทัพต่างแดน", en: "Global Outposts" },
};
