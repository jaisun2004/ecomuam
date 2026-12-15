/** Sample data for the Campaign Manager's manage tables. */

export const BRAND = "Parle";

export type Marketplace = { name: string; accepts: boolean };
export type Campaign = { id: string; name: string; marketplace: string; status: "On" | "Paused"; budget: number; spend: string; roas: string };
export type Keyword = { id: string; keyword: string; campaignId: string; bid: number | null; removing?: boolean };
export type Product = { id: string; code: string; name: string; campaignId: string };
export type HistoryEntry = {
  id: string;
  who: string;
  when: string;
  change: string;
  why?: string;
  before: string;
  after: string;
  status: string;
  marketplace: string;
  itemKey?: string;
  savedAt?: number;
};

export const MARKETPLACES: Marketplace[] = [
  { name: "Blinkit", accepts: true },
  { name: "Instamart", accepts: true },
  { name: "Zepto", accepts: true },
  { name: "Amazon India", accepts: true },
  { name: "BigBasket", accepts: false },
];

export const CAMPAIGNS: Campaign[] = [
  { id: "c1", name: "Parle-G 250g — Sponsored", marketplace: "Instamart", status: "On", budget: 12000, spend: "₹ 82K", roas: "5.1x" },
  { id: "c2", name: "Q-Commerce Biscuits Push", marketplace: "Blinkit", status: "On", budget: 8000, spend: "₹ 50K", roas: "3.8x" },
  { id: "c3", name: "Hide & Seek Evening Snack", marketplace: "Blinkit", status: "On", budget: 5000, spend: "₹ 34K", roas: "4.0x" },
  { id: "c4", name: "Bourbon Combo Offer", marketplace: "Blinkit", status: "Paused", budget: 4000, spend: "₹ 18K", roas: "2.6x" },
  { id: "c5", name: "Marie Gold New Users", marketplace: "Zepto", status: "On", budget: 6000, spend: "₹ 30K", roas: "3.2x" },
  { id: "c6", name: "Marie Gold Retargeting", marketplace: "Amazon India", status: "Paused", budget: 7500, spend: "₹ 30K", roas: "2.1x" },
  { id: "c7", name: "Bourbon Brand Awareness", marketplace: "Amazon India", status: "On", budget: 9000, spend: "₹ 50K", roas: "4.4x" },
  { id: "c8", name: "Monaco Weekend Stock-up", marketplace: "BigBasket", status: "On", budget: 3500, spend: "₹ 12K", roas: "2.9x" },
];

export const KEYWORDS: Keyword[] = [
  { id: "k1", keyword: "butter biscuits online", campaignId: "c1", bid: 280 },
  { id: "k2", keyword: "glucose biscuits", campaignId: "c1", bid: 220 },
  { id: "k3", keyword: "cream biscuits", campaignId: "c2", bid: 450 },
  { id: "k4", keyword: "biscuits combo pack", campaignId: "c2", bid: 120 },
  { id: "k5", keyword: "choco chip biscuits", campaignId: "c3", bid: 350 },
  { id: "k6", keyword: "evening snacks", campaignId: "c3", bid: 180 },
  { id: "k7", keyword: "marie biscuits", campaignId: "c5", bid: 14 },
  { id: "k8", keyword: "tea time biscuits", campaignId: "c5", bid: 11 },
  { id: "k9", keyword: "digestive biscuits", campaignId: "c6", bid: 18 },
  { id: "k10", keyword: "bourbon biscuits", campaignId: "c7", bid: 22 },
  { id: "k11", keyword: "chocolate cream biscuits", campaignId: "c7", bid: 26 },
  { id: "k12", keyword: "salted crackers", campaignId: "c8", bid: 160 },
];

export const PRODUCT_CATALOG: { code: string; name: string }[] = [
  { code: "SKU-GD250", name: "Parle-G 250g" },
  { code: "SKU-GD120", name: "Parle-G 120g" },
  { code: "SKU-MG250", name: "Marie Gold 250g" },
  { code: "SKU-MG120", name: "Marie Gold 120g" },
  { code: "SKU-HS120", name: "Hide & Seek 120g" },
  { code: "SKU-BB250", name: "Bourbon 250g" },
  { code: "SKU-BB120", name: "Bourbon 120g" },
  { code: "SKU-MN200", name: "Monaco 200g" },
];

export const PRODUCTS: Product[] = [
  { id: "p1", code: "SKU-GD250", name: "Parle-G 250g", campaignId: "c1" },
  { id: "p2", code: "SKU-GD120", name: "Parle-G 120g", campaignId: "c1" },
  { id: "p3", code: "SKU-GD120", name: "Parle-G 120g", campaignId: "c2" },
  { id: "p4", code: "SKU-HS120", name: "Hide & Seek 120g", campaignId: "c2" },
  { id: "p5", code: "SKU-HS120", name: "Hide & Seek 120g", campaignId: "c3" },
  { id: "p6", code: "SKU-BB250", name: "Bourbon 250g", campaignId: "c4" },
  { id: "p7", code: "SKU-MG250", name: "Marie Gold 250g", campaignId: "c5" },
  { id: "p8", code: "SKU-MG250", name: "Marie Gold 250g", campaignId: "c6" },
  { id: "p9", code: "SKU-BB120", name: "Bourbon 120g", campaignId: "c7" },
  { id: "p10", code: "SKU-MN200", name: "Monaco 200g", campaignId: "c8" },
];

export const HISTORY: HistoryEntry[] = [
  { id: "h1", who: "Riya Sharma", when: "14 Dec, 16:20", change: "Budget changed · Q-Commerce Biscuits Push", why: "Weekend demand", before: "₹ 7,500", after: "₹ 8,000", status: "Done", marketplace: "Blinkit" },
  { id: "h2", who: "Karan Patel", when: "14 Dec, 11:05", change: "Bid changed · \"glucose biscuits\" (Parle-G 250g — Sponsored)", before: "₹ 240", after: "₹ 220", status: "Done", marketplace: "Instamart" },
  { id: "h3", who: "Riya Sharma", when: "13 Dec, 09:40", change: "Campaign paused · Bourbon Combo Offer", why: "Out of stock in 3 cities", before: "On", after: "Paused", status: "Done", marketplace: "Blinkit" },
  { id: "h4", who: "Karan Patel", when: "12 Dec, 18:12", change: "Budget changed · Monaco Weekend Stock-up", why: "BigBasket cannot accept changes yet.", before: "₹ 3,500", after: "₹ 4,000", status: "Not applied", marketplace: "BigBasket" },
  { id: "h5", who: "Riya Sharma", when: "11 Dec, 10:02", change: "Keyword added · \"tea time snacks\" (Marie Gold Retargeting)", before: "—", after: "₹ 9", status: "Could not save", marketplace: "Amazon India" },
];

export const money = (n: number) => `₹ ${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
