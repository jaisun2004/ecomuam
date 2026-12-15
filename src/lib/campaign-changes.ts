/** Rules for changing budgets and bids in the Campaign Manager. No UI in here. */

export type ChangeType = "raise" | "lower" | "set";
export type ValueType = "percent" | "value";
export type Level = "Marketplaces" | "Campaigns" | "Keywords" | "Products";
export type ChangeKind = "budget" | "bid" | "pause" | "turnOn" | "addKeyword" | "removeKeyword" | "addProduct";

export const BUDGET_LIMIT_PCT = 10;
export const BID_LIMIT_PCT = 30;
export const WHY_MAX = 200;
export const NUMBER_ERROR = "Enter a number above zero.";
export const ZEPTO_BID_NOTE = "Zepto reports the average paid per click, not the bid you set.";
export const HISTORY_EMPTY = "No changes yet. Changes you save appear here.";

/** Positive numbers only, typed without a sign. Anything else is rejected. */
export function parsePositive(raw: string): number | null {
  const t = String(raw ?? "").trim();
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  return n > 0 ? n : null;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function applyChange(now: number, type: ChangeType, valueType: ValueType, value: number): number {
  if (type === "set") return round2(value);
  const delta = valueType === "percent" ? (now * value) / 100 : value;
  return round2(type === "raise" ? now + delta : now - delta);
}

export function changePct(now: number, next: number): number {
  if (!now) return 0;
  return Math.round(((next - now) / now) * 1000) / 10;
}

export function limitFor(kind: "budget" | "bid"): number {
  return kind === "budget" ? BUDGET_LIMIT_PCT : BID_LIMIT_PCT;
}

export function exceedsLimit(now: number, next: number, kind: "budget" | "bid"): boolean {
  if (!now) return false;
  return Math.abs(((next - now) / now) * 100) > limitFor(kind) + 1e-9;
}

export type BidUnit = { label: string; readOnly: boolean };

export function bidUnit(marketplace: string): BidUnit {
  const m = marketplace.toLowerCase();
  if (m.startsWith("zepto")) return { label: "avg per click", readOnly: true };
  if (m.startsWith("amazon")) return { label: "per click", readOnly: false };
  return { label: "per 1,000 views", readOnly: false };
}

export function joinList(names: string[]): string {
  const u = Array.from(new Set(names));
  if (u.length <= 1) return u[0] ?? "";
  return `${u.slice(0, -1).join(", ")} and ${u[u.length - 1]}`;
}

const KIND_WORDS: Record<ChangeKind, [string, string]> = {
  budget: ["budget updated", "budgets updated"],
  bid: ["bid updated", "bids updated"],
  pause: ["campaign paused", "campaigns paused"],
  turnOn: ["campaign turned on", "campaigns turned on"],
  addKeyword: ["keyword added", "keywords added"],
  removeKeyword: ["keyword removed", "keywords removed"],
  addProduct: ["product added", "products added"],
};

/** "3 budgets updated. It will be reflected in Blinkit in a short while." */
export function saveMessage(saved: { kind: ChangeKind; marketplace: string }[]): string {
  const order: ChangeKind[] = [];
  const counts = new Map<ChangeKind, number>();
  saved.forEach((s) => {
    if (!counts.has(s.kind)) order.push(s.kind);
    counts.set(s.kind, (counts.get(s.kind) ?? 0) + 1);
  });
  const parts = order.map((k) => {
    const n = counts.get(k)!;
    return `${n} ${KIND_WORDS[k][n === 1 ? 0 : 1]}`;
  });
  return `${parts.join(" and ")}. It will be reflected in ${joinList(saved.map((s) => s.marketplace))} in a short while.`;
}

export function savedStatus(): string {
  return "Saved";
}
export function updatingStatus(marketplace: string): string {
  return `Updating in ${marketplace}`;
}

export function removeConfirmText(count: number): string {
  return count === 1
    ? "Remove 1 keyword? It will be removed from the campaign in a short while."
    : `Remove ${count} keywords? They will be removed from the campaign in a short while.`;
}

export function fileDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** [Brand] [Level] [End Date].xlsx */
export function downloadFileName(brand: string, level: string, endDate: Date): string {
  return `${brand} ${level} ${fileDate(endDate)}.xlsx`;
}

/* ── Sheets ── */

export type SheetCampaign = { marketplace: string; name: string; status: string; budget: number };
export type SheetKeyword = { marketplace: string; campaign: string; keyword: string; bid: number | null };
export type SheetProduct = { marketplace: string; campaign: string; code: string; name: string };
export type SheetMarketplace = { name: string; campaigns: number; budget: number; accepts: boolean };

type Column = { header: string; instruction: string };

export const SHEET_COLUMNS: Record<Level, Column[]> = {
  Marketplaces: [
    { header: "Marketplace", instruction: "Do not edit" },
    { header: "Campaigns", instruction: "Do not edit" },
    { header: "Daily budget (₹)", instruction: "Do not edit" },
    { header: "Accepts changes", instruction: "Do not edit" },
  ],
  Campaigns: [
    { header: "Marketplace", instruction: "Do not edit" },
    { header: "Campaign", instruction: "Do not edit" },
    { header: "Status", instruction: "Do not edit" },
    { header: "Daily budget (₹)", instruction: "Do not edit" },
    { header: "Change type", instruction: "Increase, Decrease or Set to" },
    { header: "Value type", instruction: "Percentage or Value" },
    { header: "Value", instruction: "A number above zero, without a sign" },
    { header: "Pause or turn on", instruction: "Pause or Turn on. Leave blank for no change" },
  ],
  Keywords: [
    { header: "Marketplace", instruction: "Do not edit" },
    { header: "Campaign", instruction: "Do not edit. For a new keyword, type the campaign name" },
    { header: "Keyword", instruction: "Do not edit. For a new keyword, type it here" },
    { header: "Bid (₹)", instruction: "Do not edit. For a new keyword, type its bid" },
    { header: "Bid unit", instruction: "Do not edit" },
    { header: "Change type", instruction: "Increase, Decrease or Set to" },
    { header: "Value type", instruction: "Percentage or Value" },
    { header: "Value", instruction: "A number above zero, without a sign" },
    { header: "Add or remove", instruction: "Add or Remove. Leave blank for no change" },
  ],
  Products: [
    { header: "Marketplace", instruction: "Do not edit" },
    { header: "Campaign", instruction: "To add a product, add a row with the campaign name" },
    { header: "Product code", instruction: "To add a product, type its code" },
    { header: "Product", instruction: "To add a product, type its name" },
  ],
};

export const SHEET_NOTES: Record<Level, string> = {
  Marketplaces: "Note: this sheet is for reference only. Marketplaces cannot be changed from a file.",
  Campaigns: "Note: fill the change columns for the campaigns you want to change, then upload this file. Changes are sent to the marketplace in a short while after you upload.",
  Keywords: "Note: fill the change columns for the keywords you want to change, then upload this file. Zepto bids cannot be changed. Changes are sent to the marketplace in a short while after you upload.",
  Products: "Note: add a row to add a product to a campaign. Products cannot be removed or changed from a file.",
};

export type SheetData = {
  Marketplaces: SheetMarketplace[];
  Campaigns: SheetCampaign[];
  Keywords: SheetKeyword[];
  Products: SheetProduct[];
};

/** Row 1 note, row 2 column instructions, row 3 headers, row 4 onwards data. */
export function buildSheet(level: Level, data: SheetData): (string | number)[][] {
  const cols = SHEET_COLUMNS[level];
  let rows: (string | number)[][] = [];
  if (level === "Marketplaces") rows = data.Marketplaces.map((m) => [m.name, m.campaigns, m.budget, m.accepts ? "Yes" : "No"]);
  if (level === "Campaigns") rows = data.Campaigns.map((c) => [c.marketplace, c.name, c.status, c.budget, "", "", "", ""]);
  if (level === "Keywords") rows = data.Keywords.map((k) => [k.marketplace, k.campaign, k.keyword, k.bid ?? "", bidUnit(k.marketplace).label, "", "", "", ""]);
  if (level === "Products") rows = data.Products.map((p) => [p.marketplace, p.campaign, p.code, p.name]);
  return [[SHEET_NOTES[level]], cols.map((c) => c.instruction), cols.map((c) => c.header), ...rows];
}

/** Reads a sheet written by buildSheet back into one object per data row, keyed by header. */
export function readSheetRows(aoa: unknown[][]): Record<string, string>[] {
  const headers = (aoa[2] ?? []).map((h) => String(h ?? "").trim());
  return aoa
    .slice(3)
    .filter((r) => r && r.some((c) => String(c ?? "").trim() !== ""))
    .map((r) => Object.fromEntries(headers.map((h, i) => [h, String(r[i] ?? "").trim()])));
}

export function sheetChangeType(raw: string): ChangeType | null {
  const t = raw.trim().toLowerCase();
  if (t === "increase" || t === "raise") return "raise";
  if (t === "decrease" || t === "lower") return "lower";
  if (t === "set to") return "set";
  return null;
}

export function sheetValueType(raw: string): ValueType | null {
  const t = raw.trim().toLowerCase();
  if (t === "percentage") return "percent";
  if (t === "value") return "value";
  return null;
}

/* ── What each level allows ── */

export const LEVEL_RULES: Record<Level, { can: string[]; cannot: string[] }> = {
  Marketplaces: { can: [], cannot: ["Change anything. Marketplaces are view only."] },
  Campaigns: { can: ["Change budget", "Pause", "Turn on"], cannot: ["Rename, create or delete campaigns", "Change dates or targeting"] },
  Keywords: { can: ["Change bid", "Add keyword", "Remove keyword"], cannot: ["Change Zepto bids", "Change match type"] },
  Products: { can: ["Add product to campaign"], cannot: ["Remove products", "Change product details"] },
};
