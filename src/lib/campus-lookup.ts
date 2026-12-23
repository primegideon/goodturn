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

const STUDENT_SUBDOMAIN_PREFIX_RE =
  /^(stu|student|students|mail|my|alumni|grad|undergrad|ug|pg)\./;

const EMAIL_LOCAL_PART_RE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i;

const VALID_DOMAIN_RE =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

/** Requires at least one real institution label before .edu / .edu.xx / .ac.xx */
const ACADEMIC_DOMAIN_RE =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*\.(?:edu(?:\.[a-z]{2})?|ac\.[a-z]{2})$/i;

const GENERIC_SUBDOMAIN_ONLY_RE =
  /^(stu|student|students|mail|my|alumni|grad|undergrad|pg)\.(?:edu(?:\.[a-z]{2})?|ac\.[a-z]{2})$/i;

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

export function normalizeAcademicDomain(rawDomain: string): string {
  const lower = rawDomain.trim().toLowerCase();
  if (!lower || !VALID_DOMAIN_RE.test(lower)) return "";
  const stripped = lower.replace(STUDENT_SUBDOMAIN_PREFIX_RE, "");
  return VALID_DOMAIN_RE.test(stripped) ? stripped : lower;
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
  const normalizedDomain = normalizeAcademicDomain(rawDomain);

  if (
    PERSONAL_EMAIL_DOMAINS.has(rawDomain) ||
    PERSONAL_EMAIL_DOMAINS.has(normalizedDomain)
  ) {
    return {
      matched: false,
      isSandbox: true,
      schoolName: "Demo Campus",
      isExactName: false,
    };
  }

  const exactMatch =
    KNOWN_SCHOOL_DOMAINS[rawDomain] ?? KNOWN_SCHOOL_DOMAINS[normalizedDomain];
  if (exactMatch) {
    return {
      matched: true,
      isSandbox: false,
      schoolName: exactMatch,
      isExactName: true,
    };
  }

  // Only treat as academic if the normalized domain actually has an institution label
  // before .edu / .edu.xx / .ac.xx (rejects @.edu, a@.edu, a@mail.edu.gh).
  if (
    ACADEMIC_DOMAIN_RE.test(normalizedDomain) &&
    !GENERIC_SUBDOMAIN_ONLY_RE.test(normalizedDomain)
  ) {
    return {
      matched: true,
      isSandbox: false,
      schoolName: normalizedDomain,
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
