export interface LocalCampusMatch {
  matched: boolean;
  isSandbox: boolean;
  schoolName: string;
  /** True when schoolName is an exact university name rather than a fallback academic domain */
  isExactName: boolean;
}

const PERSONAL_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "outlook.com",
  "hotmail.com",
  "icloud.com",
  "me.com",
  "live.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
  "yandex.com",
  "mail.com",
]);

/**
 * Curated preview lookup keyed strictly by FULL normalized domain (never by acronym),
 * preventing collisions between institutions sharing the same initials:
 *   ucc.edu.gh -> University of Cape Coast (Ghana)
 *   ucc.edu    -> Union College of Union County, NJ (formerly Union County College, USA)
 *   ucc.ie     -> University College Cork (Ireland)
 *   ucc.edu.co -> Universidad Cooperativa de Colombia
 *   ucc.edu.ni -> Universidad Ciencias Comerciales
 * When the live backend is connected, public.preview_school_for_email and
 * private.resolve_school_by_domain query all 10,598 exact domain rows in PostgreSQL.
 */
const KNOWN_SCHOOL_DOMAINS: Record<string, string> = {
  // Ghana
  "ucc.edu.gh": "University of Cape Coast",
  "cctu.edu.gh": "Cape Coast Technical University",
  "ug.edu.gh": "University of Ghana",
  "knust.edu.gh": "Kwame Nkrumah University of Science and Technology",
  "ashesi.edu.gh": "Ashesi University",
  "gimpa.edu.gh": "Ghana Institute of Management and Public Administration (GIMPA)",
  "iug.edu.gh": "Islamic University College",
  "stu.edu.gh": "Sunyani Technical University",
  "ttu.edu.gh": "Takoradi Technical University",
  // Shared-acronym international institutions (disambiguated strictly by full domain)
  "stu.edu": "St. Thomas University (FL)",
  "stu.edu.cn": "Shantou University",
  "ucc.edu": "Union College of Union County, NJ",
  "ucc.ie": "University College Cork",
  "ucc.edu.co": "Universidad Cooperativa de Colombia",
  "ucc.edu.ni": "Universidad Ciencias Comerciales",
  "ucl.ac.uk": "University College London, University of London",
  "ucl.ac.be": "Université Catholique de Louvain",
  "ug.edu.ec": "Universidad de Guayaquil",
  "ttu.edu": "Texas Tech University",
  "cmu.edu": "Carnegie Mellon University",
  "cmu.ca": "Canadian Mennonite University",
  "cmu.ac.th": "Chiang Mai University",
  "cmu.edu.cn": "China Medical University Shenyang",
  "cmu.edu.ph": "Central Mindanao University",
  "cu.edu.eg": "Cairo University",
  "cu.ac.bd": "University of Chittagong",
  "uu.edu": "Union University",
  "uu.se": "Uppsala University",
  "uu.nl": "Utrecht University",
  "amu.ac.in": "Aligarh Muslim University",
  "amu.edu.et": "Arba Minch University",
  // US, Canada, UK, Australia
  "stanford.edu": "Stanford University",
  "berkeley.edu": "University of California, Berkeley",
  "harvard.edu": "Harvard University",
  "mit.edu": "Massachusetts Institute of Technology",
  "ucla.edu": "University of California, Los Angeles",
  "nyu.edu": "New York University",
  "columbia.edu": "Columbia University",
  "cornell.edu": "Cornell University",
  "yale.edu": "Yale University",
  "princeton.edu": "Princeton University",
  "uchicago.edu": "University of Chicago",
  "upenn.edu": "University of Pennsylvania",
  "seas.upenn.edu": "University of Pennsylvania",
  "gatech.edu": "Georgia Institute of Technology",
  "umich.edu": "University of Michigan - Ann Arbor",
  "utexas.edu": "The University of Texas at Austin",
  "tamucc.edu": "Texas A&M University - Corpus Christi",
  "utoronto.ca": "University of Toronto",
  "ox.ac.uk": "University of Oxford",
  "cam.ac.uk": "University of Cambridge",
  "imperial.ac.uk": "Imperial College London",
  "rmit.edu.au": "Royal Melbourne Institute of Technology",
  "rmit.edu.vn": "RMIT International University Vietnam",
};

const NON_UNIVERSITY_ACADEMIC_DOMAINS = new Set([
  "academia.edu",
]);

const STATE_ACADEMIC_SUFFIXES = [
  "education.nsw.edu.au",
  "education.vic.edu.au",
  "education.qld.edu.au",
  "education.wa.edu.au",
  "education.sa.edu.au",
  "education.tas.edu.au",
  "education.act.edu.au",
  "education.nt.edu.au",
  "det.nsw.edu.au",
  "nsw.edu.au",
  "vic.edu.au",
  "qld.edu.au",
  "wa.edu.au",
  "sa.edu.au",
  "tas.edu.au",
  "act.edu.au",
  "nt.edu.au",
  "eq.edu.au",
];

const STATE_ACADEMIC_SUFFIX_SET = new Set(STATE_ACADEMIC_SUFFIXES);

const GENERIC_ACADEMIC_LABELS = new Set([
  "stu",
  "student",
  "students",
  "mail",
  "my",
  "alumni",
  "grad",
  "undergrad",
  "ug",
  "pg",
  "st",
  "webmail",
  "email",
  "live",
  "connect",
  "portal",
  "campus",
  "www",
  "det",
  "education",
]);

const BARE_PUBLIC_SUFFIX_RE = /^(?:edu|ac|org|com|net|gov)(?:\.[a-z]{2})?$/i;

const EMAIL_LOCAL_PART_RE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i;

const VALID_DOMAIN_RE =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

export function isValidEmailAddress(rawEmail: string): boolean {
  const email = rawEmail.trim();
  if (!email || email.length > 254 || /\s/.test(email)) return false;

  const parts = email.split("@");
  if (parts.length !== 2) return false;

  const [localPart, domain] = parts;
  if (
    !localPart ||
    localPart.length > 64 ||
    localPart.startsWith(".") ||
    localPart.endsWith(".") ||
    localPart.includes("..") ||
    !EMAIL_LOCAL_PART_RE.test(localPart)
  ) {
    return false;
  }

  return VALID_DOMAIN_RE.test(domain);
}

/**
 * Exact-match-first parent-label lookup matching PostgreSQL `private.resolve_school_by_domain`.
 * Preserves exact sub-campus overrides while supporting arbitrary student/department subdomains
 * across any depth (e.g. st.ug.edu.gh, g.ucla.edu, student.mail.uts.edu.au, jesus.ox.ac.uk).
 */
export function resolveKnownSchoolMatch(
  rawDomain: string
): { domain: string; schoolName: string } | null {
  const lower = rawDomain.trim().replace(/^\.+|\.+$/g, "").toLowerCase();
  if (!lower || !VALID_DOMAIN_RE.test(lower)) return null;

  const parts = lower.split(".");
  for (let i = 0; i < parts.length - 1; i++) {
    const candidate = parts.slice(i).join(".");
    if (
      BARE_PUBLIC_SUFFIX_RE.test(candidate) ||
      STATE_ACADEMIC_SUFFIX_SET.has(candidate)
    ) {
      return null;
    }
    const match = KNOWN_SCHOOL_DOMAINS[candidate];
    if (match) return { domain: candidate, schoolName: match };
  }
  return null;
}

/**
 * Extracts a safe root domain for verified academic emails (.edu, .edu.xx, .ac.xx)
 * not yet present in the seeded database, mirroring `private.extract_unlisted_academic_root`.
 */
export function extractUnlistedAcademicRoot(rawDomain: string): string | null {
  const lower = rawDomain.trim().replace(/^\.+|\.+$/g, "").toLowerCase();
  if (!lower || !VALID_DOMAIN_RE.test(lower)) return null;

  for (const blocked of NON_UNIVERSITY_ACADEMIC_DOMAINS) {
    if (lower === blocked || lower.endsWith(`.${blocked}`)) {
      return null;
    }
  }

  const parts = lower.split(".");

  for (const suffix of STATE_ACADEMIC_SUFFIXES) {
    if (lower === suffix) return null;
    if (lower.endsWith(`.${suffix}`)) {
      const suffixLen = suffix.split(".").length;
      if (parts.length <= suffixLen) return null;
      const inst = parts[parts.length - suffixLen - 1];
      if (inst.length < 2 || GENERIC_ACADEMIC_LABELS.has(inst)) return null;
      return `${inst}.${suffix}`;
    }
  }

  if (parts.length >= 2 && parts[parts.length - 1] === "edu") {
    const inst = parts[parts.length - 2];
    if (inst.length < 2 || GENERIC_ACADEMIC_LABELS.has(inst)) return null;
    return `${inst}.edu`;
  }

  if (
    parts.length >= 3 &&
    (parts[parts.length - 2] === "edu" || parts[parts.length - 2] === "ac") &&
    /^[a-z]{2}$/.test(parts[parts.length - 1])
  ) {
    const inst = parts[parts.length - 3];
    if (inst.length < 2 || GENERIC_ACADEMIC_LABELS.has(inst)) return null;
    return `${inst}.${parts[parts.length - 2]}.${parts[parts.length - 1]}`;
  }

  return null;
}

export function normalizeAcademicDomain(rawDomain: string): string {
  const lower = rawDomain.trim().replace(/^\.+|\.+$/g, "").toLowerCase();
  if (!lower || !VALID_DOMAIN_RE.test(lower)) return "";
  const known = resolveKnownSchoolMatch(lower);
  if (known) return known.domain;
  return extractUnlistedAcademicRoot(lower) ?? lower;
}

export function resolveLocalCampusFromEmail(rawEmail: string): LocalCampusMatch {
  const email = rawEmail.trim().toLowerCase();
  if (!isValidEmailAddress(email)) {
    return {
      matched: false,
      isSandbox: true,
      schoolName: "Demo Campus",
      isExactName: false,
    };
  }

  const rawDomain = email.split("@")[1];

  if (PERSONAL_EMAIL_DOMAINS.has(rawDomain)) {
    return {
      matched: false,
      isSandbox: true,
      schoolName: "Demo Campus",
      isExactName: false,
    };
  }

  const knownMatch = resolveKnownSchoolMatch(rawDomain);
  if (knownMatch) {
    return {
      matched: true,
      isSandbox: false,
      schoolName: knownMatch.schoolName,
      isExactName: true,
    };
  }

  const unlistedRoot = extractUnlistedAcademicRoot(rawDomain);
  if (unlistedRoot) {
    return {
      matched: true,
      isSandbox: false,
      schoolName: unlistedRoot,
      isExactName: false,
    };
  }

  return {
    matched: false,
    isSandbox: true,
    schoolName: "Demo Campus",
    isExactName: false,
  };
}
