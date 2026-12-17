import type { HousingPlace } from "./housing-finder";

export const bedroomSizes = [0, 1, 2, 3, 4] as const;
export type BedroomSize = (typeof bedroomSizes)[number];
export const bedroomLabel = (size: BedroomSize) => ["Studio", "1 bedroom", "2 bedrooms", "3 bedrooms", "4 or more bedrooms"][size];
type IncomeElection = "50" | "60" | "average";
export const incomeLabels: Record<IncomeElection, string> = {
  "50": "50% of area median income", "60": "60% of area median income", average: "Income averaging",
};
export type HousingPreferenceEvidence = {
  bedrooms: Record<BedroomSize, number | null>;
  incomeElection: IncomeElection | null;
};
export type HousingPreferences = {
  bedrooms: BedroomSize | null; incomeElection: IncomeElection | null;
  voucher: boolean; accessibility: boolean; transit: boolean; includeUnknown: boolean;
};
export const emptyHousingPreferences: HousingPreferences = {
  bedrooms: null, incomeElection: null, voucher: false, accessibility: false, transit: false, includeUnknown: false,
};

// Source definitions: HUD LIHTC property collection form HUD-52695. Unit-size counts
// describe the development. INC_CEIL is its election, including income averaging.
export const hudPreferenceFields = ["N_0BR", "N_1BR", "N_2BR", "N_3BR", "N_4BR", "INC_CEIL"];

function unitCount(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

export function readHudPreferenceEvidence(row: Record<string, unknown>): HousingPreferenceEvidence {
  const counts = bedroomSizes.map(size => unitCount(row[`N_${size}BR`]));
  const sum = counts.reduce<number>((total, count) => total + (count ?? 0), 0);
  const total = unitCount(row.N_UNITS);
  const complete = total !== null && total > 0 && sum === total && counts.every(n => n !== null);
  const inconsistent = total !== null && sum > total;
  const bedrooms: HousingPreferenceEvidence["bedrooms"] = { 0: null, 1: null, 2: null, 3: null, 4: null };
  for (const size of bedroomSizes) {
    const count = counts[size];
    // Some real, populated developments report five zeroes. Only count zero as
    // an absence when all bedroom counts reconcile with the reported total.
    bedrooms[size] = inconsistent || (count === 0 && !complete) ? null : count;
  }
  const code = String(row.INC_CEIL ?? "").trim();
  const incomeElection = code === "1" ? "50" : code === "2" ? "60" : code === "3" ? "average" : null;
  return { bedrooms, incomeElection };
}

type EvidenceStatus = "match" | "unknown" | "excluded";
type PreferenceCheck = { label: string; status: EvidenceStatus; detail: string };
export function evaluateHousingPreferences(place: HousingPlace, prefs: HousingPreferences): { status: EvidenceStatus; checks: PreferenceCheck[] } {
  const checks: PreferenceCheck[] = [];
  const evidence = place.kind === "tax-credit" ? place.preferenceEvidence : undefined;
  if (prefs.bedrooms !== null) {
    const count = evidence?.bedrooms[prefs.bedrooms] ?? null;
    checks.push({
      label: bedroomLabel(prefs.bedrooms), status: count === null ? "unknown" : count > 0 ? "match" : "excluded",
      detail: count === null ? "The directory gives no reliable count for this size. Ask the leasing office."
        : count === 0 ? "HUD’s complete property breakdown lists zero units of this size."
          : `HUD’s property record lists ${count} ${count === 1 ? "unit" : "units"} of this size. Confirm which are affordable and currently available.`,
    });
  }
  if (prefs.incomeElection !== null) {
    const reported = evidence?.incomeElection;
    checks.push({
      label: "Project income election", status: !reported ? "unknown" : reported === prefs.incomeElection ? "match" : "excluded",
      detail: reported ? `HUD records this project’s election as ${incomeLabels[reported]}. A leasing office must confirm the limit and rent for a specific unit and household size.`
        : "The source does not give a project election. Ask the property about current income limits by household size.",
    });
  }
  if (prefs.voucher) checks.push({ label: "Tenant-based voucher", status: "unknown", detail: place.kind === "housing-authority"
    ? "This is an authority office. Ask for current participating landlords and the local process."
    : "The record does not verify whether a landlord can lease this unit with your voucher. Contact the property and your housing authority." });
  if (prefs.accessibility) checks.push({ label: "Accessibility", status: "unknown", detail:
    "Ask about the exact accessible features you need, such as a step-free entrance or accessible bathroom, and which units have them." });
  if (prefs.transit) checks.push({ label: "Transit access", status: "unknown", detail:
    "Confirm the walk or roll to a stop, accessible route, service hours and travel time with the local transit provider." });
  const status = checks.some(check => check.status === "excluded") ? "excluded"
    : checks.some(check => check.status === "unknown") ? "unknown" : "match";
  return { status, checks };
}

export const housingLocalSources = [
  { key: "austin", title: "Austin’s Affordable Housing Online Search Tool", href: "https://www.austintexas.gov/housing/programs/affordable-housing-online-search-tool-ahost",
    area: "City of Austin, Texas", description: "Search the city’s income-restricted properties by income and household size. The property manager confirms current openings and terms." },
  { key: "ecs", title: "Emergency Charitable Services of North Carolina", href: "https://ecsofnc.org/housing",
    area: "Southeastern North Carolina", description: "Browse housing programs and rental records in Bladen, Brunswick, Columbus, New Hanover and Pender counties. Contact the listed provider for current openings." },
] as const;
const ecsCounties = new Set(["NC:017", "NC:019", "NC:047", "NC:129", "NC:141"]);
export function relevantHousingSource(zip: string, places: HousingPlace[]) {
  const local = places.filter(place => place.scope === "zip" && place.zip === zip);
  if (local.some(place => place.state === "TX" && place.city.trim().toLowerCase() === "austin")) return "austin";
  if (local.some(place => place.state === "NC" && place.countyFips && ecsCounties.has(place.countyFips))) return "ecs";
  return null;
}
