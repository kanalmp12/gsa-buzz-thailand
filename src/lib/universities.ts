import type { Locale } from "@/lib/i18n";
import { EXTRA_UNIVERSITY_CATALOG } from "@/data/extra-universities";

export type UniversityCategory =
  | "public_autonomous"
  | "public"
  | "community_college"
  | "rajabhat"
  | "rajamangala"
  | "private_university"
  | "private_institute"
  | "private_college"
  | "non_mhesi"
  | "vocational"
  | "overseas";

export type UniversityFilterGroup = "all" | "thai" | "vocational" | "overseas";

export interface ThaiUniversityEntry {
  abbrEn: string;
  abbrTh: string;
  nameTh: string;
  nameEn: string;
  category: UniversityCategory;
  aliases?: readonly string[];
}

export const THAI_UNIVERSITY_CATALOG: readonly ThaiUniversityEntry[] = [
  // ── รัฐ · ในกำกับ (26) ───────────────────────────────────────────────────────
  {
    abbrEn: "CU",
    abbrTh: "จุฬาฯ",
    nameTh: "จุฬาลงกรณ์มหาวิทยาลัย",
    nameEn: "Chulalongkorn University",
    category: "public_autonomous",
    aliases: ["Chula", "จุฬา"],
  },
  {
    abbrEn: "KU",
    abbrTh: "มก.",
    nameTh: "มหาวิทยาลัยเกษตรศาสตร์",
    nameEn: "Kasetsart University",
    category: "public_autonomous",
    aliases: ["Kaset", "เกษตร"],
  },
  {
    abbrEn: "KKU",
    abbrTh: "มข.",
    nameTh: "มหาวิทยาลัยขอนแก่น",
    nameEn: "Khon Kaen University",
    category: "public_autonomous",
  },
  {
    abbrEn: "CMU",
    abbrTh: "มช.",
    nameTh: "มหาวิทยาลัยเชียงใหม่",
    nameEn: "Chiang Mai University",
    category: "public_autonomous",
  },
  {
    abbrEn: "TSU",
    abbrTh: "มทษ.",
    nameTh: "มหาวิทยาลัยทักษิณ",
    nameEn: "Thaksin University",
    category: "public_autonomous",
  },
  {
    abbrEn: "KMUTT",
    abbrTh: "มจธ.",
    nameTh: "มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าธนบุรี",
    nameEn: "King Mongkut's University of Technology Thonburi",
    category: "public_autonomous",
    aliases: ["บางมด", "Bangmod"],
  },
  {
    abbrEn: "KMUTNB",
    abbrTh: "มจพ.",
    nameTh: "มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าพระนครเหนือ",
    nameEn: "King Mongkut's University of Technology North Bangkok",
    category: "public_autonomous",
    aliases: ["พระนครเหนือ"],
  },
  {
    abbrEn: "SUT",
    abbrTh: "มทส.",
    nameTh: "มหาวิทยาลัยเทคโนโลยีสุรนารี",
    nameEn: "Suranaree University of Technology",
    category: "public_autonomous",
    aliases: ["สุรนารี"],
  },
  {
    abbrEn: "TU",
    abbrTh: "มธ.",
    nameTh: "มหาวิทยาลัยธรรมศาสตร์",
    nameEn: "Thammasat University",
    category: "public_autonomous",
    aliases: ["ธรรมศาสตร์", "Thammasat"],
  },
  {
    abbrEn: "BUU",
    abbrTh: "มบ.",
    nameTh: "มหาวิทยาลัยบูรพา",
    nameEn: "Burapha University",
    category: "public_autonomous",
  },
  {
    abbrEn: "UP",
    abbrTh: "มพ.",
    nameTh: "มหาวิทยาลัยพะเยา",
    nameEn: "University of Phayao",
    category: "public_autonomous",
  },
  {
    abbrEn: "MCU",
    abbrTh: "มจร",
    nameTh: "มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย",
    nameEn: "Mahachulalongkornrajavidyalaya University",
    category: "public_autonomous",
  },
  {
    abbrEn: "MBU",
    abbrTh: "มมร",
    nameTh: "มหาวิทยาลัยมหามกุฏราชวิทยาลัย",
    nameEn: "Mahamakut Buddhist University",
    category: "public_autonomous",
  },
  {
    abbrEn: "MU",
    abbrTh: "มม.",
    nameTh: "มหาวิทยาลัยมหิดล",
    nameEn: "Mahidol University",
    category: "public_autonomous",
    aliases: ["Mahidol", "ศาลายา"],
  },
  {
    abbrEn: "MFU",
    abbrTh: "มฟล.",
    nameTh: "มหาวิทยาลัยแม่ฟ้าหลวง",
    nameEn: "Mae Fah Luang University",
    category: "public_autonomous",
  },
  {
    abbrEn: "WU",
    abbrTh: "มวล.",
    nameTh: "มหาวิทยาลัยวลัยลักษณ์",
    nameEn: "Walailak University",
    category: "public_autonomous",
  },
  {
    abbrEn: "SWU",
    abbrTh: "มศว",
    nameTh: "มหาวิทยาลัยศรีนครินทรวิโรฒ",
    nameEn: "Srinakharinwirot University",
    category: "public_autonomous",
    aliases: ["ประสานมิตร"],
  },
  {
    abbrEn: "SU",
    abbrTh: "มศก.",
    nameTh: "มหาวิทยาลัยศิลปากร",
    nameEn: "Silpakorn University",
    category: "public_autonomous",
  },
  {
    abbrEn: "SDU",
    abbrTh: "มสด.",
    nameTh: "มหาวิทยาลัยสวนดุสิต",
    nameEn: "Suan Dusit University",
    category: "public_autonomous",
  },
  {
    abbrEn: "PSU",
    abbrTh: "ม.อ.",
    nameTh: "มหาวิทยาลัยสงขลานครินทร์",
    nameEn: "Prince of Songkla University",
    category: "public_autonomous",
    aliases: ["มอ"],
  },
  {
    abbrEn: "PGVIM",
    abbrTh: "สก.",
    nameTh: "สถาบันดนตรีกัลยาณิวัฒนา",
    nameEn: "Princess Galyani Vadhana Institute of Music",
    category: "public_autonomous",
  },
  {
    abbrEn: "KMITL",
    abbrTh: "สจล.",
    nameTh: "สถาบันเทคโนโลยีพระจอมเกล้าเจ้าคุณทหารลาดกระบัง",
    nameEn: "King Mongkut's Institute of Technology Ladkrabang",
    category: "public_autonomous",
    aliases: ["ลาดกระบัง", "Ladkrabang"],
  },
  {
    abbrEn: "MJU",
    abbrTh: "มจ.",
    nameTh: "มหาวิทยาลัยแม่โจ้",
    nameEn: "Maejo University",
    category: "public_autonomous",
  },
  {
    abbrEn: "CDTI",
    abbrTh: "สทจ.",
    nameTh: "สถาบันเทคโนโลยีจิตรลดา",
    nameEn: "Chitralada Technology Institute",
    category: "public_autonomous",
  },
  {
    abbrEn: "STIN",
    abbrTh: "สปส.",
    nameTh: "สถาบันการพยาบาลศรีสวรินทิรา สภากาชาดไทย",
    nameEn: "Srisavarindhira Thai Red Cross Institute of Nursing",
    category: "public_autonomous",
  },
  {
    abbrEn: "NIDA",
    abbrTh: "นิด้า",
    nameTh: "สถาบันบัณฑิตพัฒนบริหารศาสตร์",
    nameEn: "National Institute of Development Administration",
    category: "public_autonomous",
    aliases: ["สบพ.", "NIDA"],
  },

  // ── รัฐ · ของรัฐ (10) ────────────────────────────────────────────────────────
  {
    abbrEn: "KSU",
    abbrTh: "มกส.",
    nameTh: "มหาวิทยาลัยกาฬสินธุ์",
    nameEn: "Kalasin University",
    category: "public",
  },
  {
    abbrEn: "NPU",
    abbrTh: "มนพ.",
    nameTh: "มหาวิทยาลัยนครพนม",
    nameEn: "Nakhon Phanom University",
    category: "public",
  },
  {
    abbrEn: "PNU",
    abbrTh: "มนร.",
    nameTh: "มหาวิทยาลัยนราธิวาสราชนครินทร์",
    nameEn: "Princess of Naradhiwas University",
    category: "public",
  },
  {
    abbrEn: "NU",
    abbrTh: "มน.",
    nameTh: "มหาวิทยาลัยนเรศวร",
    nameEn: "Naresuan University",
    category: "public",
  },
  {
    abbrEn: "MSU",
    abbrTh: "มมส.",
    nameTh: "มหาวิทยาลัยมหาสารคาม",
    nameEn: "Mahasarakham University",
    category: "public",
  },
  {
    abbrEn: "RU",
    abbrTh: "มร.",
    nameTh: "มหาวิทยาลัยรามคำแหง",
    nameEn: "Ramkhamhaeng University",
    category: "public",
    aliases: ["ราม"],
  },
  {
    abbrEn: "STOU",
    abbrTh: "มสธ.",
    nameTh: "มหาวิทยาลัยสุโขทัยธรรมาธิราช",
    nameEn: "Sukhothai Thammathirat Open University",
    category: "public",
  },
  {
    abbrEn: "UBU",
    abbrTh: "มอบ.",
    nameTh: "มหาวิทยาลัยอุบลราชธานี",
    nameEn: "Ubon Ratchathani University",
    category: "public",
  },
  {
    abbrEn: "PIT",
    abbrTh: "สทป.",
    nameTh: "สถาบันเทคโนโลยีปทุมวัน",
    nameEn: "Pathumwan Institute of Technology",
    category: "public",
  },
  {
    abbrEn: "ICCS",
    abbrTh: "สวช.",
    nameTh: "สถาบันวิทยาลัยชุมชน",
    nameEn: "Institute of Community Colleges",
    category: "public",
  },

  // ── วิทยาลัยชุมชน (21) ───────────────────────────────────────────────────────
  {
    abbrEn: "TRATCC",
    abbrTh: "วชช.ตราด",
    nameTh: "วิทยาลัยชุมชนตราด",
    nameEn: "Trat Community College",
    category: "community_college",
  },
  {
    abbrEn: "TAKCC",
    abbrTh: "วชช.ตาก",
    nameTh: "วิทยาลัยชุมชนตาก",
    nameEn: "Tak Community College",
    category: "community_college",
  },
  {
    abbrEn: "NWTCC",
    abbrTh: "วชช.นราธิวาส",
    nameTh: "วิทยาลัยชุมชนนราธิวาส",
    nameEn: "Narathiwat Community College",
    category: "community_college",
  },
  {
    abbrEn: "NANCC",
    abbrTh: "วชช.น่าน",
    nameTh: "วิทยาลัยชุมชนน่าน",
    nameEn: "Nan Community College",
    category: "community_college",
  },
  {
    abbrEn: "BRMCC",
    abbrTh: "วชช.บุรีรัมย์",
    nameTh: "วิทยาลัยชุมชนบุรีรัมย์",
    nameEn: "Buriram Community College",
    category: "community_college",
  },
  {
    abbrEn: "PTNCC",
    abbrTh: "วชช.ปัตตานี",
    nameTh: "วิทยาลัยชุมชนปัตตานี",
    nameEn: "Pattani Community College",
    category: "community_college",
  },
  {
    abbrEn: "PNGCC",
    abbrTh: "วชช.พังงา",
    nameTh: "วิทยาลัยชุมชนพังงา",
    nameEn: "Phang-nga Community College",
    category: "community_college",
  },
  {
    abbrEn: "PCTCC",
    abbrTh: "วชช.พิจิตร",
    nameTh: "วิทยาลัยชุมชนพิจิตร",
    nameEn: "Phichit Community College",
    category: "community_college",
  },
  {
    abbrEn: "PRECC",
    abbrTh: "วชช.แพร่",
    nameTh: "วิทยาลัยชุมชนแพร่",
    nameEn: "Phrae Community College",
    category: "community_college",
  },
  {
    abbrEn: "MDHCC",
    abbrTh: "วชช.มุกดาหาร",
    nameTh: "วิทยาลัยชุมชนมุกดาหาร",
    nameEn: "Mukdahan Community College",
    category: "community_college",
  },
  {
    abbrEn: "MHSCC",
    abbrTh: "วชช.แม่ฮ่องสอน",
    nameTh: "วิทยาลัยชุมชนแม่ฮ่องสอน",
    nameEn: "Mae Hong Son Community College",
    category: "community_college",
  },
  {
    abbrEn: "YSTCC",
    abbrTh: "วชช.ยโสธร",
    nameTh: "วิทยาลัยชุมชนยโสธร",
    nameEn: "Yasothon Community College",
    category: "community_college",
  },
  {
    abbrEn: "YLACC",
    abbrTh: "วชช.ยะลา",
    nameTh: "วิทยาลัยชุมชนยะลา",
    nameEn: "Yala Community College",
    category: "community_college",
  },
  {
    abbrEn: "RNGCC",
    abbrTh: "วชช.ระนอง",
    nameTh: "วิทยาลัยชุมชนระนอง",
    nameEn: "Ranong Community College",
    category: "community_college",
  },
  {
    abbrEn: "SKACC",
    abbrTh: "วชช.สงขลา",
    nameTh: "วิทยาลัยชุมชนสงขลา",
    nameEn: "Songkhla Community College",
    category: "community_college",
  },
  {
    abbrEn: "STNCC",
    abbrTh: "วชช.สตูล",
    nameTh: "วิทยาลัยชุมชนสตูล",
    nameEn: "Satun Community College",
    category: "community_college",
  },
  {
    abbrEn: "SKNCC",
    abbrTh: "วชช.สมุทรสาคร",
    nameTh: "วิทยาลัยชุมชนสมุทรสาคร",
    nameEn: "Samut Sakhon Community College",
    category: "community_college",
  },
  {
    abbrEn: "SKWCC",
    abbrTh: "วชช.สระแก้ว",
    nameTh: "วิทยาลัยชุมชนสระแก้ว",
    nameEn: "Sa Kaeo Community College",
    category: "community_college",
  },
  {
    abbrEn: "NBPCC",
    abbrTh: "วชช.หนองบัวลำภู",
    nameTh: "วิทยาลัยชุมชนหนองบัวลำภู",
    nameEn: "Nongbualamphu Community College",
    category: "community_college",
  },
  {
    abbrEn: "UTICC",
    abbrTh: "วชช.อุทัยธานี",
    nameTh: "วิทยาลัยชุมชนอุทัยธานี",
    nameEn: "Uthai Thani Community College",
    category: "community_college",
  },
  {
    abbrEn: "STHCC",
    abbrTh: "วชช.สุโขทัย",
    nameTh: "วิทยาลัยชุมชนสุโขทัย",
    nameEn: "Sukhothai Community College",
    category: "community_college",
  },

  // ── ราชภัฏ (38) ─────────────────────────────────────────────────────────────
  {
    abbrEn: "KRU",
    abbrTh: "มรภ.กจ.",
    nameTh: "มหาวิทยาลัยราชภัฏกาญจนบุรี",
    nameEn: "Kanchanaburi Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "KPRU",
    abbrTh: "มรภ.กพ.",
    nameTh: "มหาวิทยาลัยราชภัฏกำแพงเพชร",
    nameEn: "Kamphaeng Phet Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "CRU",
    abbrTh: "มรภ.จก.",
    nameTh: "มหาวิทยาลัยราชภัฏจันทรเกษม",
    nameEn: "Chandrakasem Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "CPRU",
    abbrTh: "มรภ.ชย.",
    nameTh: "มหาวิทยาลัยราชภัฏชัยภูมิ",
    nameEn: "Chaiyaphum Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "CRRU",
    abbrTh: "มรภ.ชร.",
    nameTh: "มหาวิทยาลัยราชภัฏเชียงราย",
    nameEn: "Chiang Rai Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "CMRU",
    abbrTh: "มรภ.ชม.",
    nameTh: "มหาวิทยาลัยราชภัฏเชียงใหม่",
    nameEn: "Chiang Mai Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "TRU",
    abbrTh: "มรภ.ทส.",
    nameTh: "มหาวิทยาลัยราชภัฏเทพสตรี",
    nameEn: "Thepsatri Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "DRU",
    abbrTh: "มรภ.ธบ.",
    nameTh: "มหาวิทยาลัยราชภัฏธนบุรี",
    nameEn: "Dhonburi Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "NPRU",
    abbrTh: "มรภ.นป.",
    nameTh: "มหาวิทยาลัยราชภัฏนครปฐม",
    nameEn: "Nakhon Pathom Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "NRRU",
    abbrTh: "มรภ.นม.",
    nameTh: "มหาวิทยาลัยราชภัฏนครราชสีมา",
    nameEn: "Nakhon Ratchasima Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "NSTRU",
    abbrTh: "มรภ.นศ.",
    nameTh: "มหาวิทยาลัยราชภัฏนครศรีธรรมราช",
    nameEn: "Nakhon Si Thammarat Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "NSRU",
    abbrTh: "มรภ.นว.",
    nameTh: "มหาวิทยาลัยราชภัฏนครสวรรค์",
    nameEn: "Nakhon Sawan Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "BSRU",
    abbrTh: "มรภ.บส.",
    nameTh: "มหาวิทยาลัยราชภัฏบ้านสมเด็จเจ้าพระยา",
    nameEn: "Bansomdejchaopraya Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "BRU",
    abbrTh: "มรภ.บร.",
    nameTh: "มหาวิทยาลัยราชภัฏบุรีรัมย์",
    nameEn: "Buriram Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "PNRU",
    abbrTh: "มรภ.พน.",
    nameTh: "มหาวิทยาลัยราชภัฏพระนคร",
    nameEn: "Phranakhon Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "ARU",
    abbrTh: "มรภ.อย.",
    nameTh: "มหาวิทยาลัยราชภัฏพระนครศรีอยุธยา",
    nameEn: "Phranakhon Si Ayutthaya Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "PSRU",
    abbrTh: "มรภ.พส.",
    nameTh: "มหาวิทยาลัยราชภัฏพิบูลสงคราม",
    nameEn: "Pibulsongkram Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "PBRU",
    abbrTh: "มรภ.พบ.",
    nameTh: "มหาวิทยาลัยราชภัฏเพชรบุรี",
    nameEn: "Phetchaburi Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "PCRU",
    abbrTh: "มรภ.พช.",
    nameTh: "มหาวิทยาลัยราชภัฏเพชรบูรณ์",
    nameEn: "Phetchabun Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "PKRU",
    abbrTh: "มรภ.ภก.",
    nameTh: "มหาวิทยาลัยราชภัฏภูเก็ต",
    nameEn: "Phuket Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "RMU",
    abbrTh: "มรภ.มค.",
    nameTh: "มหาวิทยาลัยราชภัฏมหาสารคาม",
    nameEn: "Rajabhat Maha Sarakham University",
    category: "rajabhat",
  },
  {
    abbrEn: "YRU",
    abbrTh: "มรภ.ยล.",
    nameTh: "มหาวิทยาลัยราชภัฏยะลา",
    nameEn: "Yala Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "RERU",
    abbrTh: "มรภ.รอ.",
    nameTh: "มหาวิทยาลัยราชภัฏร้อยเอ็ด",
    nameEn: "Roi Et Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "RRU",
    abbrTh: "มรภ.รน.",
    nameTh: "มหาวิทยาลัยราชภัฏราชนครินทร์",
    nameEn: "Rajabhat Rajanagarindra University",
    category: "rajabhat",
  },
  {
    abbrEn: "RBRU",
    abbrTh: "มรภ.รพ.",
    nameTh: "มหาวิทยาลัยราชภัฏรำไพพรรณี",
    nameEn: "Rambhai Barni Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "LPRU",
    abbrTh: "มรภ.ลป.",
    nameTh: "มหาวิทยาลัยราชภัฏลำปาง",
    nameEn: "Lampang Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "LRU",
    abbrTh: "มรภ.ลย.",
    nameTh: "มหาวิทยาลัยราชภัฏเลย",
    nameEn: "Loei Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "VRU",
    abbrTh: "มรภ.วล.",
    nameTh: "มหาวิทยาลัยราชภัฏวไลยอลงกรณ์ ในพระบรมราชูปถัมภ์",
    nameEn: "Valaya Alongkorn Rajabhat University",
    category: "rajabhat",
    aliases: ["วไลยอลงกรณ์"],
  },
  {
    abbrEn: "SSKRU",
    abbrTh: "มรภ.ศก.",
    nameTh: "มหาวิทยาลัยราชภัฏศรีสะเกษ",
    nameEn: "Sisaket Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "SNRU",
    abbrTh: "มรภ.สน.",
    nameTh: "มหาวิทยาลัยราชภัฏสกลนคร",
    nameEn: "Sakon Nakhon Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "SKRU",
    abbrTh: "มรภ.สข.",
    nameTh: "มหาวิทยาลัยราชภัฏสงขลา",
    nameEn: "Songkhla Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "SSRU",
    abbrTh: "มรภ.สส.",
    nameTh: "มหาวิทยาลัยราชภัฏสวนสุนันทา",
    nameEn: "Suan Sunandha Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "SRU",
    abbrTh: "มรภ.สฎ.",
    nameTh: "มหาวิทยาลัยราชภัฏสุราษฎ์ธานี",
    nameEn: "Suratthani Rajabhat University",
    category: "rajabhat",
    aliases: ["มหาวิทยาลัยราชภัฏสุราษฎร์ธานี", "สุราษฎร์ธานี"],
  },
  {
    abbrEn: "SRRU",
    abbrTh: "มรภ.สร.",
    nameTh: "มหาวิทยาลัยราชภัฏสุรินทร์",
    nameEn: "Surindra Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "MCRU",
    abbrTh: "มรภ.มจ.",
    nameTh: "มหาวิทยาลัยราชภัฏหมู่บ้านจอมบึง",
    nameEn: "Muban Chombueng Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "UDRU",
    abbrTh: "มรภ.อด.",
    nameTh: "มหาวิทยาลัยราชภัฏอุดรธานี",
    nameEn: "Udon Thani Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "URU",
    abbrTh: "มรภ.อต.",
    nameTh: "มหาวิทยาลัยราชภัฏอุตรดิตถ์",
    nameEn: "Uttaradit Rajabhat University",
    category: "rajabhat",
  },
  {
    abbrEn: "UBRU",
    abbrTh: "มรภ.อบ.",
    nameTh: "มหาวิทยาลัยราชภัฏอุบลราชธานี",
    nameEn: "Ubon Ratchathani Rajabhat University",
    category: "rajabhat",
  },

  // ── ราชมงคล (9) ─────────────────────────────────────────────────────────────
  {
    abbrEn: "RMUTK",
    abbrTh: "มทร.กรุงเทพ",
    nameTh: "มหาวิทยาลัยเทคโนโลยีราชมงคลกรุงเทพ",
    nameEn: "Rajamangala University of Technology Krungthep",
    category: "rajamangala",
  },
  {
    abbrEn: "RMUTTO",
    abbrTh: "มทร.ตะวันออก",
    nameTh: "มหาวิทยาลัยเทคโนโลยีราชมงคลตะวันออก",
    nameEn: "Rajamangala University of Technology Tawan-ok",
    category: "rajamangala",
  },
  {
    abbrEn: "RMUTT",
    abbrTh: "มทร.ธัญบุรี",
    nameTh: "มหาวิทยาลัยเทคโนโลยีราชมงคลธัญบุรี",
    nameEn: "Rajamangala University of Technology Thanyaburi",
    category: "rajamangala",
  },
  {
    abbrEn: "RMUTP",
    abbrTh: "มทร.พระนคร",
    nameTh: "มหาวิทยาลัยเทคโนโลยีราชมงคลพระนคร",
    nameEn: "Rajamangala University of Technology Phra Nakhon",
    category: "rajamangala",
  },
  {
    abbrEn: "RMUTR",
    abbrTh: "มทร.รัตนโกสินทร์",
    nameTh: "มหาวิทยาลัยเทคโนโลยีราชมงคลรัตนโกสินทร์",
    nameEn: "Rajamangala University of Technology Rattanakosin",
    category: "rajamangala",
  },
  {
    abbrEn: "RMUTL",
    abbrTh: "มทร.ล้านนา",
    nameTh: "มหาวิทยาลัยเทคโนโลยีราชมงคลล้านนา",
    nameEn: "Rajamangala University of Technology Lanna",
    category: "rajamangala",
  },
  {
    abbrEn: "RUTS",
    abbrTh: "มทร.ศรีวิชัย",
    nameTh: "มหาวิทยาลัยเทคโนโลยีราชมงคลศรีวิชัย",
    nameEn: "Rajamangala University of Technology Srivijaya",
    category: "rajamangala",
    aliases: ["RMUTSV"],
  },
  {
    abbrEn: "RUS",
    abbrTh: "มทร.สุวรรณภูมิ",
    nameTh: "มหาวิทยาลัยเทคโนโลยีราชมงคลสุวรรณภูมิ",
    nameEn: "Rajamangala University of Technology Suvarnabhumi",
    category: "rajamangala",
    aliases: ["RMUTSB"],
  },
  {
    abbrEn: "RMUTI",
    abbrTh: "มทร.อีสาน",
    nameTh: "มหาวิทยาลัยเทคโนโลยีราชมงคลอีสาน",
    nameEn: "Rajamangala University of Technology Isan",
    category: "rajamangala",
  },

  // ── เอกชน · มหาวิทยาลัยเอกชน (43) ───────────────────────────────────────────
  {
    abbrEn: "BU",
    abbrTh: "มกท.",
    nameTh: "มหาวิทยาลัยกรุงเทพ",
    nameEn: "Bangkok University",
    category: "private_university",
  },
  {
    abbrEn: "BTU",
    abbrTh: "มกธ.",
    nameTh: "มหาวิทยาลัยกรุงเทพธนบุรี",
    nameEn: "Bangkokthonburi University",
    category: "private_university",
  },
  {
    abbrEn: "BSU",
    abbrTh: "มกสภ.",
    nameTh: "มหาวิทยาลัยกรุงเทพสุวรรณภูมิ",
    nameEn: "Bangkok Suvarnabhumi University",
    category: "private_university",
  },
  {
    abbrEn: "UMT",
    abbrTh: "มจทอ.",
    nameTh: "มหาวิทยาลัยการจัดการและเทคโนโลยีอีสเทิร์น",
    nameEn: "University of Management and Technology",
    category: "private_university",
  },
  {
    abbrEn: "KRIRK",
    abbrTh: "ม.เกริก",
    nameTh: "มหาวิทยาลัยเกริก",
    nameEn: "Krirk University",
    category: "private_university",
  },
  {
    abbrEn: "KBU",
    abbrTh: "มกบ.",
    nameTh: "มหาวิทยาลัยเกษมบัณฑิต",
    nameEn: "Kasem Bundit University",
    category: "private_university",
  },
  {
    abbrEn: "CTU",
    abbrTh: "มคต.",
    nameTh: "มหาวิทยาลัยคริสเตียน",
    nameEn: "Christian University of Thailand",
    category: "private_university",
  },
  {
    abbrEn: "CPU",
    abbrTh: "มจพย.",
    nameTh: "มหาวิทยาลัยเจ้าพระยา",
    nameEn: "Chao Phraya University",
    category: "private_university",
  },
  {
    abbrEn: "CNU",
    abbrTh: "มฉกจ.",
    nameTh: "มหาวิทยาลัยเฉลิมกาญจนา",
    nameEn: "Chalermkarnchana University",
    category: "private_university",
  },
  {
    abbrEn: "SIU",
    abbrTh: "มชว.",
    nameTh: "มหาวิทยาลัยชินวัตร",
    nameEn: "Shinawatra University",
    category: "private_university",
    aliases: ["มหาวิทยาลัยเมธารัถย์"],
  },
  {
    abbrEn: "SJU",
    abbrTh: "มซจ.",
    nameTh: "มหาวิทยาลัยเซนต์จอห์น",
    nameEn: "Saint John's University",
    category: "private_university",
  },
  {
    abbrEn: "TPU",
    abbrTh: "มตป.",
    nameTh: "มหาวิทยาลัยตาปี",
    nameEn: "Tapee University",
    category: "private_university",
  },
  {
    abbrEn: "MUT",
    abbrTh: "มทม.",
    nameTh: "มหาวิทยาลัยเทคโนโลยีมหานคร",
    nameEn: "Mahanakorn University of Technology",
    category: "private_university",
  },
  {
    abbrEn: "TBU",
    abbrTh: "มธน.",
    nameTh: "มหาวิทยาลัยธนบุรี",
    nameEn: "Thonburi University",
    category: "private_university",
  },
  {
    abbrEn: "DPU",
    abbrTh: "มธบ.",
    nameTh: "มหาวิทยาลัยธุรกิจบัณฑิตย์",
    nameEn: "Dhurakij Pundit University",
    category: "private_university",
  },
  {
    abbrEn: "NBU",
    abbrTh: "มนก.",
    nameTh: "มหาวิทยาลัยนอร์ทกรุงเทพ",
    nameEn: "North Bangkok University",
    category: "private_university",
  },
  {
    abbrEn: "NCU",
    abbrTh: "มนช.",
    nameTh: "มหาวิทยาลัยนอร์ท-เชียงใหม่",
    nameEn: "North-Chiang Mai University",
    category: "private_university",
  },
  {
    abbrEn: "STIU",
    abbrTh: "มสฟ.",
    nameTh: "มหาวิทยาลัยนานาชาติแสตมฟอร์ด",
    nameEn: "Stamford International University",
    category: "private_university",
  },
  {
    abbrEn: "AIU",
    abbrTh: "มนอป.",
    nameTh: "มหาวิทยาลัยนานาชาติเอเชีย-แปซิฟิก",
    nameEn: "Asia-Pacific International University",
    category: "private_university",
  },
  {
    abbrEn: "NTU",
    abbrTh: "มนช.",
    nameTh: "มหาวิทยาลัยเนชั่น",
    nameEn: "Nation University",
    category: "private_university",
  },
  {
    abbrEn: "PTU",
    abbrTh: "มปท.",
    nameTh: "มหาวิทยาลัยปทุมธานี",
    nameEn: "Pathumthani University",
    category: "private_university",
  },
  {
    abbrEn: "PYU",
    abbrTh: "มพย.",
    nameTh: "มหาวิทยาลัยพายัพ",
    nameEn: "Payap University",
    category: "private_university",
  },
  {
    abbrEn: "PLU",
    abbrTh: "มพล.",
    nameTh: "มหาวิทยาลัยพิษณุโลก",
    nameEn: "Phitsanulok University",
    category: "private_university",
  },
  {
    abbrEn: "FTU",
    abbrTh: "มฟน.",
    nameTh: "มหาวิทยาลัยฟาฏอนี",
    nameEn: "Fatoni University",
    category: "private_university",
  },
  {
    abbrEn: "FEU",
    abbrTh: "มฟอ.",
    nameTh: "มหาวิทยาลัยฟาร์อีสเทอร์น",
    nameEn: "The Far Eastern University",
    category: "private_university",
  },
  {
    abbrEn: "UCST",
    abbrTh: "มภก.",
    nameTh: "มหาวิทยาลัยภาคกลาง",
    nameEn: "University of Central Thailand",
    category: "private_university",
  },
  {
    abbrEn: "NEU",
    abbrTh: "มภตอ.",
    nameTh: "มหาวิทยาลัยภาคตะวันออกเฉียงเหนือ",
    nameEn: "North Eastern University",
    category: "private_university",
  },
  {
    abbrEn: "RSU",
    abbrTh: "มรส.",
    nameTh: "มหาวิทยาลัยรังสิต",
    nameEn: "Rangsit University",
    category: "private_university",
  },
  {
    abbrEn: "RBAC",
    abbrTh: "มรบ.",
    nameTh: "มหาวิทยาลัยรัตนบัณฑิต",
    nameEn: "Rattana Bundit University",
    category: "private_university",
  },
  {
    abbrEn: "RTU",
    abbrTh: "มรธ.",
    nameTh: "มหาวิทยาลัยราชธานี",
    nameEn: "Ratchathani University",
    category: "private_university",
  },
  {
    abbrEn: "RPU",
    abbrTh: "มรพ.",
    nameTh: "มหาวิทยาลัยราชพฤกษ์",
    nameEn: "Rajapruk University",
    category: "private_university",
  },
  {
    abbrEn: "VU",
    abbrTh: "มวช.",
    nameTh: "มหาวิทยาลัยวงษ์ชวลิตกุล",
    nameEn: "Vongchavalitkul University",
    category: "private_university",
  },
  {
    abbrEn: "WTU",
    abbrTh: "มวท.",
    nameTh: "มหาวิทยาลัยเวสเทิร์น",
    nameEn: "Western University",
    category: "private_university",
  },
  {
    abbrEn: "SPU",
    abbrTh: "มศป.",
    nameTh: "มหาวิทยาลัยศรีปทุม",
    nameEn: "Sripatum University",
    category: "private_university",
  },
  {
    abbrEn: "SIAM",
    abbrTh: "ม.สยาม",
    nameTh: "มหาวิทยาลัยสยาม",
    nameEn: "Siam University",
    category: "private_university",
  },
  {
    abbrEn: "UTCC",
    abbrTh: "มกค.",
    nameTh: "มหาวิทยาลัยหอการค้าไทย",
    nameEn: "University of the Thai Chamber of Commerce",
    category: "private_university",
  },
  {
    abbrEn: "HCU",
    abbrTh: "มฉก.",
    nameTh: "มหาวิทยาลัยหัวเฉียวเฉลิมพระเกียรติ",
    nameEn: "Huachiew Chalermprakiet University",
    category: "private_university",
  },
  {
    abbrEn: "HU",
    abbrTh: "มหญ.",
    nameTh: "มหาวิทยาลัยหาดใหญ่",
    nameEn: "Hatyai University",
    category: "private_university",
  },
  {
    abbrEn: "ABAC",
    abbrTh: "เอแบค",
    nameTh: "มหาวิทยาลัยอัสสัมชัญ",
    nameEn: "Assumption University",
    category: "private_university",
    aliases: ["AU", "ม.อัสสัมชัญ"],
  },
  {
    abbrEn: "EAU",
    abbrTh: "มออ.",
    nameTh: "มหาวิทยาลัยอีสเทิร์นเอเชีย",
    nameEn: "Eastern Asia University",
    category: "private_university",
  },
  {
    abbrEn: "SAU",
    abbrTh: "มออค.",
    nameTh: "มหาวิทยาลัยเอเชียอาคเนย์",
    nameEn: "Southeast Asia University",
    category: "private_university",
  },
  {
    abbrEn: "SBU",
    abbrTh: "มซบ.",
    nameTh: "มหาวิทยาลัยเซาธ์อีสท์บางกอก",
    nameEn: "Southeast Bangkok University",
    category: "private_university",
  },
  {
    abbrEn: "STIC",
    abbrTh: "มนซท.",
    nameTh: "มหาวิทยาลัยนานาชาติเซนต์เทเรซา",
    nameEn: "St Theresa International University",
    category: "private_university",
  },

  // ── เอกชน · สถาบันเอกชน (11) ────────────────────────────────────────────────
  {
    abbrEn: "KI",
    abbrTh: "สกต.",
    nameTh: "สถาบันกันตนา",
    nameEn: "Kantana Institute",
    category: "private_institute",
  },
  {
    abbrEn: "PIM",
    abbrTh: "พีไอเอ็ม",
    nameTh: "สถาบันการจัดการปัญญาภิวัฒน์",
    nameEn: "Panyapiwat Institute of Management",
    category: "private_institute",
    aliases: ["สจป."],
  },
  {
    abbrEn: "ILFA",
    abbrTh: "สรปช.",
    nameTh: "สถาบันการเรียนรู้เพื่อปวงชน",
    nameEn: "Institute of Learning for All",
    category: "private_institute",
  },
  {
    abbrEn: "TNI",
    abbrTh: "สทน.",
    nameTh: "สถาบันเทคโนโลยีไทย-ญี่ปุ่น",
    nameEn: "Thai-Nichi Institute of Technology",
    category: "private_institute",
  },
  {
    abbrEn: "SVIT",
    abbrTh: "สสทส.",
    nameTh: "สถาบันสารสาสน์เทคโนโลยีแห่งสุวรรณภูมิ",
    nameEn: "Sarasas Suvarnabhumi Institute of Technology",
    category: "private_institute",
    aliases: ["สถาบันเทคโนโลยีแห่งสุวรรณภูมิ"],
  },
  {
    abbrEn: "IESA",
    abbrTh: "สวกอ.",
    nameTh: "สถาบันวิทยาการประกอบการแห่งอโยธยา",
    nameEn: "Institute of Entrepreneurship Ayothaya",
    category: "private_institute",
  },
  {
    abbrEn: "RPI",
    abbrTh: "สรภ.",
    nameTh: "สถาบันรัชต์ภาคย์",
    nameEn: "Rajapark Institute",
    category: "private_institute",
  },
  {
    abbrEn: "VISTEC",
    abbrTh: "สวส.",
    nameTh: "สถาบันวิทยสิริเมธี",
    nameEn: "Vidyasirimedhi Institute of Science and Technology",
    category: "private_institute",
  },
  {
    abbrEn: "PIMS",
    abbrTh: "สวป.",
    nameTh: "สถาบันวิทยาการจัดการแห่งแปซิฟิค",
    nameEn: "Pacific Institute of Management Science",
    category: "private_institute",
  },
  {
    abbrEn: "ARSOM",
    abbrTh: "สอศ.",
    nameTh: "สถาบันอาศรมศิลป์",
    nameEn: "Arsom Silp Institute of the Arts",
    category: "private_institute",
  },
  {
    abbrEn: "CGI",
    abbrTh: "สบจ.",
    nameTh: "สถาบันบัณฑิตศึกษาจุฬาภรณ์",
    nameEn: "Chulabhorn Graduate Institute",
    category: "private_institute",
  },

  // ── เอกชน · วิทยาลัย (16) ──────────────────────────────────────────────────
  {
    abbrEn: "CRC",
    abbrTh: "วชร.",
    nameTh: "วิทยาลัยเชียงราย",
    nameEn: "Chiangrai College",
    category: "private_college",
  },
  {
    abbrEn: "SLC",
    abbrTh: "วซล.",
    nameTh: "วิทยาลัยเซนต์หลุยส์",
    nameEn: "Saint Louis College",
    category: "private_college",
  },
  {
    abbrEn: "DTC",
    abbrTh: "วดธ.",
    nameTh: "วิทยาลัยดุสิตธานี",
    nameEn: "Dusit Thani College",
    category: "private_college",
  },
  {
    abbrEn: "TSC",
    abbrTh: "วทส.",
    nameTh: "วิทยาลัยทองสุข",
    nameEn: "Thongsook College",
    category: "private_college",
  },
  {
    abbrEn: "PTC",
    abbrTh: "วทพ.",
    nameTh: "วิทยาลัยเทคโนโลยีพนมวันท์",
    nameEn: "Phanomwan College of Technology",
    category: "private_college",
  },
  {
    abbrEn: "SCT",
    abbrTh: "วทต.",
    nameTh: "วิทยาลัยเทคโนโลยีภาคใต้",
    nameEn: "Southern College of Technology",
    category: "private_college",
  },
  {
    abbrEn: "STC",
    abbrTh: "วทสม.",
    nameTh: "วิทยาลัยเทคโนโลยีสยาม",
    nameEn: "Siam Technology College",
    category: "private_college",
  },
  {
    abbrEn: "NMC",
    abbrTh: "วนม.",
    nameTh: "วิทยาลัยนครราชสีมา",
    nameEn: "Nakhonratchasima College",
    category: "private_college",
  },
  {
    abbrEn: "RIC",
    abbrTh: "วนรฟ.",
    nameTh: "วิทยาลัยนานาชาติราฟเฟิลส์",
    nameEn: "Raffles International College",
    category: "private_college",
  },
  {
    abbrEn: "CAS",
    abbrTh: "วบอ.",
    nameTh: "วิทยาลัยบัณฑิตเอเซีย",
    nameEn: "College of Asian Scholars",
    category: "private_college",
    aliases: ["วิทยาลัยบัณฑิตเอเชีย", "เอเชีย"],
  },
  {
    abbrEn: "PBC",
    abbrTh: "วพบ.",
    nameTh: "วิทยาลัยพิชญบัณฑิต",
    nameEn: "Pitchayabundit College",
    category: "private_college",
  },
  {
    abbrEn: "IBC",
    abbrTh: "วพน.",
    nameTh: "วิทยาลัยพุทธศาสนานานาชาติ",
    nameEn: "International Buddhist College",
    category: "private_college",
  },
  {
    abbrEn: "NTC",
    abbrTh: "วนท.",
    nameTh: "วิทยาลัยนอร์ทเทิร์น",
    nameEn: "Northern College",
    category: "private_college",
  },
  {
    abbrEn: "SPC",
    abbrTh: "วสต.",
    nameTh: "วิทยาลัยสันตพล",
    nameEn: "Santapol College",
    category: "private_college",
  },
  {
    abbrEn: "STBC",
    abbrTh: "วสธ.",
    nameTh: "วิทยาลัยแสงธรรม",
    nameEn: "Saengtham College",
    category: "private_college",
  },
  {
    abbrEn: "LIT",
    abbrTh: "วอล.",
    nameTh: "วิทยาลัยอินเตอร์เทคลำปาง",
    nameEn: "Lampang Inter-Tech College",
    category: "private_college",
  },

  // ── นอกสังกัด (18) ──────────────────────────────────────────────────────────
  {
    abbrEn: "CGSC",
    abbrTh: "รร.สธ.ทบ.",
    nameTh: "โรงเรียนเสนาธิการทหารบก",
    nameEn: "Command and General Staff College",
    category: "non_mhesi",
  },
  {
    abbrEn: "NKRAFA",
    abbrTh: "รร.นอ.",
    nameTh: "โรงเรียนนายเรืออากาศนวมินทกษัตริยาธิราช",
    nameEn: "Navaminda Kasatriyadhiraj Royal Air Force Academy",
    category: "non_mhesi",
  },
  {
    abbrEn: "NMU",
    abbrTh: "มนม.",
    nameTh: "มหาวิทยาลัยนวมินทราธิราช",
    nameEn: "Navamindradhiraj University",
    category: "non_mhesi",
  },
  {
    abbrEn: "PCM",
    abbrTh: "วพม.",
    nameTh: "วิทยาลัยแพทยศาสตร์พระมงกุฎเกล้า",
    nameEn: "Phramongkutklao College of Medicine",
    category: "non_mhesi",
  },
  {
    abbrEn: "RTNCN",
    abbrTh: "วพร.",
    nameTh: "วิทยาลัยพยาบาลกองทัพเรือ",
    nameEn: "Royal Thai Navy College of Nursing",
    category: "non_mhesi",
  },
  {
    abbrEn: "RTANC",
    abbrTh: "วพบ.ทบ.",
    nameTh: "วิทยาลัยพยาบาลกองทัพบก",
    nameEn: "Royal Thai Army Nursing College",
    category: "non_mhesi",
  },
  {
    abbrEn: "PNC",
    abbrTh: "วพต.",
    nameTh: "วิทยาลัยพยาบาลตำรวจ",
    nameEn: "Police Nursing College",
    category: "non_mhesi",
  },
  {
    abbrEn: "RTAFNC",
    abbrTh: "วพอ.",
    nameTh: "วิทยาลัยพยาบาลทหารอากาศ",
    nameEn: "Royal Thai Air Force Nursing College",
    category: "non_mhesi",
  },
  {
    abbrEn: "CATC",
    abbrTh: "สบพ.",
    nameTh: "สถาบันการบินพลเรือน",
    nameEn: "Civil Aviation Training Center",
    category: "non_mhesi",
  },
  {
    abbrEn: "BPI",
    abbrTh: "สบศ.",
    nameTh: "สถาบันบัณฑิตพัฒนศิลป์",
    nameEn: "Bunditpatanasilpa Institute",
    category: "non_mhesi",
  },
  {
    abbrEn: "PI",
    abbrTh: "สบช.",
    nameTh: "สถาบันพระบรมราชชนก",
    nameEn: "Praboromarajchanok Institute",
    category: "non_mhesi",
  },
  {
    abbrEn: "TNSU",
    abbrTh: "มกช.",
    nameTh: "มหาวิทยาลัยการกีฬาแห่งชาติ",
    nameEn: "Thailand National Sports University",
    category: "non_mhesi",
  },
  {
    abbrEn: "CRMA",
    abbrTh: "รร.จปร.",
    nameTh: "โรงเรียนนายร้อยพระจุลจอมเกล้า",
    nameEn: "Chulachomklao Royal Military Academy",
    category: "non_mhesi",
  },
  {
    abbrEn: "RPCA",
    abbrTh: "รร.นรต.",
    nameTh: "โรงเรียนนายร้อยตำรวจ",
    nameEn: "Royal Police Cadet Academy",
    category: "non_mhesi",
  },
  {
    abbrEn: "IRRC",
    abbrTh: "วชป.",
    nameTh: "วิทยาลัยการชลประทาน",
    nameEn: "Irrigation College",
    category: "non_mhesi",
  },
  {
    abbrEn: "RTNA",
    abbrTh: "รร.นร.",
    nameTh: "โรงเรียนนายเรือ",
    nameEn: "Royal Thai Naval Academy",
    category: "non_mhesi",
  },
  {
    abbrEn: "MMTC",
    abbrTh: "ศฝพ.",
    nameTh: "ศูนย์ฝึกพาณิชย์นาวี",
    nameEn: "Merchant Marine Training Centre",
    category: "non_mhesi",
  },
  {
    abbrEn: "CRA",
    abbrTh: "รจภ.",
    nameTh: "ราชวิทยาลัยจุฬาภรณ์",
    nameEn: "Chulabhorn Royal Academy",
    category: "non_mhesi",
  },
] as const;

export const VERIFIED_UNIVERSITY_CATALOG: readonly ThaiUniversityEntry[] = [
  ...THAI_UNIVERSITY_CATALOG,
  ...EXTRA_UNIVERSITY_CATALOG,
];

function stripParenAbbr(raw: string): string {
  return raw.replace(/\s*\([^()]+\)\s*$/, "").trim();
}

function extractParenAbbr(raw: string): string | null {
  const m = raw.match(/\(([^()]{2,20})\)\s*$/);
  return m ? m[1].trim() : null;
}

/**
 * Strips punctuation, trailing dots, dashes, and collapses whitespace so
 * typos like "CU." or "ม.ช." cleanly canonicalize to their real university,
 * while pure-punctuation garbage like "--" or "..." becomes "" and is rejected.
 */
function normalizeUniToken(raw: string): string {
  return raw
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .toLowerCase()
    .replace(/[.,·•'"`’“”!?/\\|()[\]{}_–—-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compactUniToken(raw: string): string {
  return normalizeUniToken(raw).replace(/\s+/g, "");
}

function entryMatchesCandidate(
  entry: ThaiUniversityEntry,
  normalized: string,
  compacted: string,
): boolean {
  const fields = [
    entry.abbrEn,
    entry.abbrTh,
    entry.nameTh,
    entry.nameEn,
    ...(entry.aliases ?? []),
  ];
  for (const field of fields) {
    const nf = normalizeUniToken(field);
    if (!nf) continue;
    if (nf === normalized) return true;
    const cf = nf.replace(/\s+/g, "");
    if (cf.length >= 2 && cf === compacted) return true;
  }
  return false;
}

export function findUniversityEntry(
  raw: string | null | undefined,
): ThaiUniversityEntry | null {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return null;

  const baseNorm = normalizeUniToken(trimmed);
  if (baseNorm.length < 2) return null;

  const rawCandidates = [trimmed, stripParenAbbr(trimmed)];
  const parenAbbr = extractParenAbbr(trimmed);
  if (parenAbbr) rawCandidates.push(parenAbbr);

  const uniqueCandidates = Array.from(
    new Set(rawCandidates.map((c) => c.trim()).filter(Boolean)),
  );

  for (const candidate of uniqueCandidates) {
    const norm = normalizeUniToken(candidate);
    const comp = compactUniToken(candidate);
    if (norm.length < 2) continue;
    const hit = VERIFIED_UNIVERSITY_CATALOG.find((entry) =>
      entryMatchesCandidate(entry, norm, comp),
    );
    if (hit) return hit;
  }

  return null;
}

export function getCanonicalUniversityLabel(
  entry: ThaiUniversityEntry,
  locale: Locale = "th",
): string {
  if (entry.category === "overseas") {
    return entry.nameEn === entry.abbrEn
      ? entry.nameEn
      : `${entry.nameEn} (${entry.abbrEn})`;
  }
  return locale === "th"
    ? `${entry.nameTh} (${entry.abbrEn})`
    : `${entry.nameEn} (${entry.abbrEn})`;
}

export function validateVerifiedUniversity(
  raw: string | null | undefined,
  locale: Locale = "th",
):
  | { ok: true; entry: ThaiUniversityEntry; canonicalName: string }
  | { ok: false; error: string } {
  const entry = findUniversityEntry(raw);
  if (!entry) {
    return {
      ok: false,
      error:
        locale === "th"
          ? "กรุณาเลือกชื่อมหาวิทยาลัยหรือสถาบันจริงจากรายการที่รับรองเท่านั้น (ไม่อนุญาตให้พิมพ์ข้อความสุ่มหรือสัญลักษณ์)"
          : "Please select a real verified university or institution from the directory.",
    };
  }
  return {
    ok: true,
    entry,
    canonicalName: getCanonicalUniversityLabel(entry, "th"),
  };
}

export function isVerifiedUniversity(raw: string | null | undefined): boolean {
  return Boolean(findUniversityEntry(raw));
}

function matchesFilterGroup(
  entry: ThaiUniversityEntry,
  group: UniversityFilterGroup,
): boolean {
  if (group === "all") return true;
  if (group === "overseas") return entry.category === "overseas";
  if (group === "vocational") return entry.category === "vocational";
  return entry.category !== "overseas" && entry.category !== "vocational";
}

function getSearchMatchTier(entry: ThaiUniversityEntry, q: string): number | null {
  const qNorm = normalizeUniToken(q);
  const qComp = compactUniToken(q);
  if (!qNorm) return 2;

  const shortFields = [
    entry.abbrEn,
    entry.abbrTh,
    ...(entry.aliases ?? []),
  ].map(normalizeUniToken);
  const fullFields = [entry.nameTh, entry.nameEn].map(normalizeUniToken);

  if (
    shortFields.some((f) => f === qNorm || f.replace(/\s+/g, "") === qComp) ||
    fullFields.some((f) => f === qNorm || f.replace(/\s+/g, "") === qComp)
  ) {
    return 0;
  }
  if (
    shortFields.some((f) => f.startsWith(qNorm)) ||
    fullFields.some((f) => f.startsWith(qNorm))
  ) {
    return 1;
  }
  if (
    shortFields.some((f) => f.includes(qNorm)) ||
    fullFields.some((f) => f.includes(qNorm))
  ) {
    return 2;
  }
  return null;
}

export function filterUniversities(
  query: string,
  group: UniversityFilterGroup = "all",
): ThaiUniversityEntry[] {
  const pool = VERIFIED_UNIVERSITY_CATALOG.filter((entry) =>
    matchesFilterGroup(entry, group),
  );
  const q = normalizeUniToken(query);
  if (!q) return pool;

  const scored: Array<{ entry: ThaiUniversityEntry; tier: number; index: number }> = [];
  for (let i = 0; i < pool.length; i += 1) {
    const entry = pool[i];
    const tier = getSearchMatchTier(entry, q);
    if (tier !== null) {
      scored.push({ entry, tier, index: i });
    }
  }

  scored.sort((a, b) => a.tier - b.tier || a.index - b.index);
  return scored.map((item) => item.entry);
}

export function formatUniversityCompact(
  stored: string | null | undefined,
  locale: Locale,
): string {
  const trimmed = (stored ?? "").trim();
  if (!trimmed) return "";
  const entry = findUniversityEntry(trimmed);
  if (!entry) return trimmed;
  if (entry.category === "overseas") {
    return entry.abbrTh || entry.abbrEn;
  }
  return locale === "th" ? `${entry.abbrEn} · ${entry.abbrTh}` : entry.abbrEn;
}

export function formatUniversityDisplay(
  stored: string | null | undefined,
  locale: Locale,
): string {
  const trimmed = (stored ?? "").trim();
  if (!trimmed) return "";
  const entry = findUniversityEntry(trimmed);
  if (!entry) return trimmed;
  return getCanonicalUniversityLabel(entry, locale);
}

export function matchesUniversitySearch(
  stored: string | null | undefined,
  query: string,
): boolean {
  const trimmed = (stored ?? "").trim();
  const q = normalizeUniToken(query);
  if (!q) return true;
  if (normalizeUniToken(trimmed).includes(q)) return true;

  const entry = findUniversityEntry(trimmed);
  if (!entry) return false;
  return getSearchMatchTier(entry, q) !== null;
}
