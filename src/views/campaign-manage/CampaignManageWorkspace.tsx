import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import * as XLSX from "xlsx";
import { Upload, Plus } from "lucide-react";
import { toast } from "sonner";
import PanelCard from "@/components/sw/PanelCard";
import { SIDEBAR_WIDTH } from "@/components/Sidebar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useDateRange } from "@/contexts/DateRangeContext";
import {
  ChangeKind, HISTORY_EMPTY, Level, NUMBER_ERROR, SheetData, ZEPTO_BID_NOTE, applyChange, bidUnit, buildSheet,
  downloadFileName, parsePositive, readSheetRows, removeConfirmText, saveMessage, sheetChangeType, sheetValueType,
  updatingStatus,
} from "@/lib/campaign-changes";
import {
  BRAND, CAMPAIGNS, Campaign, HISTORY, HistoryEntry, KEYWORDS, Keyword, MARKETPLACES, PRODUCTS, PRODUCT_CATALOG,
  Product, money,
} from "./data";
import ChangeValueDialog, { ChangeRow, IneligibleRow } from "./ChangeValueDialog";
import UploadChangesDialog from "./UploadChangesDialog";

type Tab = Level | "Changes history";
const TABS: Tab[] = ["Marketplaces", "Campaigns", "Keywords", "Products", "Changes history"];
const SAVED_FOR_MS = 4000;

type Pending =
  | { kind: "budget" | "bid"; id: string; value: number }
  | { kind: "pause" | "turnOn" | "removeKeyword"; id: string }
  | { kind: "addKeyword"; campaignId: string; keyword: string; bid: number | null }
  | { kind: "addProduct"; campaignId: string; code: string; name: string };

/** Kept outside the component so saved changes and history survive moving between screens. */
const store = { campaigns: CAMPAIGNS, keywords: KEYWORDS, products: PRODUCTS, history: HISTORY, seq: 0 };

const accepts = (marketplace: string) => MARKETPLACES.find((m) => m.name === marketplace)?.accepts ?? false;
const cannotAccept = (marketplace: string) => `${marketplace} cannot accept changes yet.`;
const nowLabel = () => {
  const d = new Date();
  return `${d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}, ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
};

/** A budget or bid cell: click to edit, Enter or leaving keeps the draft, Escape cancels. */
const MoneyCell: React.FC<{
  now: number | null; draft?: number; editable: boolean; label: string; onDraft: (v: number | null) => void;
}> = ({ now, draft, editable, label, onDraft }) => {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const cancelled = useRef(false);

  const keep = () => {
    setEditing(false);
    if (cancelled.current) { cancelled.current = false; return; }
    const n = parsePositive(text);
    if (n === null) return;
    onDraft(n === now ? null : n);
  };

  if (editing) {
    return (
      <Input
        autoFocus
        value={text}
        inputMode="decimal"
        aria-label={label}
        onChange={(e) => setText(e.target.value)}
        onBlur={keep}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          if (e.key === "Escape") { cancelled.current = true; (e.target as HTMLInputElement).blur(); }
        }}
        className="h-7 w-24 text-right text-xs font-mono ml-auto"
      />
    );
  }

  const shown = draft !== undefined ? (
    <span className="inline-flex items-center gap-1.5">
      <span className="w-1.5 h-1.5 rounded-full bg-primary" aria-hidden />
      <span className="font-bold text-foreground">{money(draft)}</span>
      <span className="text-muted-foreground">{now === null ? "—" : money(now)}</span>
    </span>
  ) : (
    <span className="text-foreground">{now === null ? "—" : money(now)}</span>
  );

  if (!editable) return <span className="font-mono">{shown}</span>;
  return (
    <button
      aria-label={label}
      onClick={() => { setText(String(draft ?? now ?? "")); setEditing(true); }}
      className="font-mono rounded px-1 -mx-1 hover:bg-surface-2 cursor-text"
    >
      {shown}
    </button>
  );
};

const th = "text-left py-2 font-normal";
const thr = "text-right py-2 font-normal";

const CampaignManageWorkspace: React.FC = () => {
  const { currentRange } = useDateRange();
  const [campaigns, setCampaigns] = useState<Campaign[]>(store.campaigns);
  const [keywords, setKeywords] = useState<Keyword[]>(store.keywords);
  const [products, setProducts] = useState<Product[]>(store.products);
  const [history, setHistory] = useState<HistoryEntry[]>(store.history);
  const [tab, setTab] = useState<Tab>("Campaigns");
  const [sel, setSel] = useState<Record<string, string[]>>({ Campaigns: [], Keywords: [], Products: [] });
  const [drafts, setDrafts] = useState<Record<string, number>>({});
  const [changeDialog, setChangeDialog] = useState<null | "budget" | "bid">(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [addKw, setAddKw] = useState<null | { campaignId: string; text: string; bid: string }>(null);
  const [addProd, setAddProd] = useState<null | { campaignId: string; code: string }>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [now, setNow] = useState(Date.now());

  useEffect(() => { Object.assign(store, { campaigns, keywords, products, history }); }, [campaigns, keywords, products, history]);

  // "Saved" moves on to "Updating in [Marketplace]" a few seconds later. It never reaches "Done" by itself.
  const waiting = history.some((h) => h.status === "Saved" && h.savedAt && now - h.savedAt < SAVED_FOR_MS);
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [waiting]);

  const statusOf = (h: HistoryEntry) =>
    h.status === "Saved" && h.savedAt && now - h.savedAt >= SAVED_FOR_MS ? updatingStatus(h.marketplace) : h.status;

  const lastChange = useMemo(() => {
    const m: Record<string, string> = {};
    [...history].reverse().forEach((h) => {
      if (h.itemKey && h.savedAt) m[h.itemKey] = statusOf(h);
    });
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [history, now]);

  const campaignById = (id: string) => campaigns.find((c) => c.id === id);
  const kwLabel = (k: Keyword) => `"${k.keyword}" (${campaignById(k.campaignId)?.name ?? ""})`;

  /* ── Saving ── */

  const commit = (pending: Pending[], why = "", extra: HistoryEntry[] = []) => {
    const entries: HistoryEntry[] = [];
    const saved: { kind: ChangeKind; marketplace: string }[] = [];
    let cs = campaigns, ks = keywords, ps = products;
    const when = nowLabel();
    const add = (kind: ChangeKind, marketplace: string, itemKey: string, change: string, before: string, after: string) => {
      store.seq += 1;
      entries.push({ id: `n${store.seq}`, who: "You", when, change, why: why || undefined, before, after, status: "Saved", marketplace, itemKey, savedAt: Date.now() });
      saved.push({ kind, marketplace });
    };

    pending.forEach((p) => {
      if (p.kind === "budget") {
        const c = cs.find((x) => x.id === p.id);
        if (!c) return;
        add("budget", c.marketplace, `c:${c.id}`, `Budget changed · ${c.name}`, money(c.budget), money(p.value));
        cs = cs.map((x) => (x.id === c.id ? { ...x, budget: p.value } : x));
      } else if (p.kind === "bid") {
        const k = ks.find((x) => x.id === p.id);
        const c = k && cs.find((x) => x.id === k.campaignId);
        if (!k || !c) return;
        add("bid", c.marketplace, `k:${k.id}`, `Bid changed · "${k.keyword}" (${c.name})`, k.bid === null ? "—" : money(k.bid), money(p.value));
        ks = ks.map((x) => (x.id === k.id ? { ...x, bid: p.value } : x));
      } else if (p.kind === "pause" || p.kind === "turnOn") {
        const c = cs.find((x) => x.id === p.id);
        if (!c) return;
        const to = p.kind === "pause" ? "Paused" : "On";
        add(p.kind, c.marketplace, `c:${c.id}`, `${p.kind === "pause" ? "Campaign paused" : "Campaign turned on"} · ${c.name}`, c.status, to);
        cs = cs.map((x) => (x.id === c.id ? { ...x, status: to } : x));
      } else if (p.kind === "removeKeyword") {
        const k = ks.find((x) => x.id === p.id);
        const c = k && cs.find((x) => x.id === k.campaignId);
        if (!k || !c) return;
        add("removeKeyword", c.marketplace, `k:${k.id}`, `Keyword removed · "${k.keyword}" (${c.name})`, k.bid === null ? "In campaign" : money(k.bid), "Removed");
        ks = ks.map((x) => (x.id === k.id ? { ...x, removing: true } : x));
      } else if (p.kind === "addKeyword") {
        const c = cs.find((x) => x.id === p.campaignId);
        if (!c) return;
        store.seq += 1;
        const id = `kn${store.seq}`;
        add("addKeyword", c.marketplace, `k:${id}`, `Keyword added · "${p.keyword}" (${c.name})`, "—", p.bid === null ? "Added" : money(p.bid));
        ks = [...ks, { id, keyword: p.keyword, campaignId: c.id, bid: p.bid }];
      } else if (p.kind === "addProduct") {
        const c = cs.find((x) => x.id === p.campaignId);
        if (!c) return;
        store.seq += 1;
        const id = `pn${store.seq}`;
        add("addProduct", c.marketplace, `p:${id}`, `Product added · ${p.name} (${c.name})`, "—", "Added");
        ps = [...ps, { id, code: p.code, name: p.name, campaignId: c.id }];
      }
    });

    if (entries.length === 0 && extra.length === 0) return;
    setCampaigns(cs); setKeywords(ks); setProducts(ps);
    setHistory((h) => [...entries.reverse(), ...extra, ...h]);
    setNow(Date.now());
    if (saved.length) toast.success(saveMessage(saved));
  };

  /* ── Selection ── */

  const selIds = (l: string) => sel[l] ?? [];
  const toggle = (l: string, id: string) =>
    setSel((s) => ({ ...s, [l]: s[l].includes(id) ? s[l].filter((x) => x !== id) : [...s[l], id] }));
  const toggleAll = (l: string, ids: string[]) =>
    setSel((s) => ({ ...s, [l]: s[l].length === ids.length ? [] : ids }));
  const clearSel = (l: string) => setSel((s) => ({ ...s, [l]: [] }));

  const selCampaigns = campaigns.filter((c) => selIds("Campaigns").includes(c.id));
  const selKeywords = keywords.filter((k) => selIds("Keywords").includes(k.id));
  const pausable = selCampaigns.filter((c) => c.status === "On" && accepts(c.marketplace));
  const startable = selCampaigns.filter((c) => c.status === "Paused" && accepts(c.marketplace));
  const removable = selKeywords.filter((k) => !k.removing && accepts(campaignById(k.campaignId)?.marketplace ?? ""));

  /* ── Change dialog rows ── */

  const dialogRows = (): { rows: ChangeRow[]; ineligible: IneligibleRow[] } => {
    const rows: ChangeRow[] = [];
    const ineligible: IneligibleRow[] = [];
    if (changeDialog === "budget") {
      selCampaigns.forEach((c) => {
        if (!accepts(c.marketplace)) ineligible.push({ id: c.id, name: c.name, secondary: c.marketplace, reason: cannotAccept(c.marketplace) });
        else rows.push({ id: c.id, name: c.name, secondary: c.marketplace, now: c.budget });
      });
    }
    if (changeDialog === "bid") {
      selKeywords.forEach((k) => {
        const c = campaignById(k.campaignId);
        const mp = c?.marketplace ?? "";
        const secondary = `${c?.name ?? ""} · ${mp}`;
        const reason = k.removing ? "This keyword is being removed."
          : !accepts(mp) ? cannotAccept(mp)
          : bidUnit(mp).readOnly ? ZEPTO_BID_NOTE
          : k.bid === null ? "No bid is set for this keyword yet." : null;
        if (reason) ineligible.push({ id: k.id, name: k.keyword, secondary, reason });
        else rows.push({ id: k.id, name: k.keyword, secondary, now: k.bid as number });
      });
    }
    return { rows, ineligible };
  };

  /* ── Drafts ── */

  const draftCount = Object.keys(drafts).length;
  const setDraft = (key: string, v: number | null) =>
    setDrafts((d) => { const n = { ...d }; if (v === null) delete n[key]; else n[key] = v; return n; });
  const saveDrafts = () => {
    commit(Object.entries(drafts).map(([key, value]) => {
      const [kind, id] = key.split(":");
      return { kind: kind as "budget" | "bid", id, value };
    }));
    setDrafts({});
  };

  /* ── Download and upload ── */

  const sheetData = (only?: { level: Level; ids: string[] }): SheetData => {
    const pick = <T extends { id: string }>(l: Level, list: T[]) => (only && only.level === l ? list.filter((x) => only.ids.includes(x.id)) : list);
    return {
      Marketplaces: MARKETPLACES.map((m) => {
        const own = campaigns.filter((c) => c.marketplace === m.name);
        return { name: m.name, campaigns: own.length, budget: own.reduce((s, c) => s + c.budget, 0), accepts: m.accepts };
      }),
      Campaigns: pick("Campaigns", campaigns).map((c) => ({ marketplace: c.marketplace, name: c.name, status: c.status, budget: c.budget })),
      Keywords: pick("Keywords", keywords.filter((k) => !k.removing)).map((k) => {
        const c = campaignById(k.campaignId);
        return { marketplace: c?.marketplace ?? "", campaign: c?.name ?? "", keyword: k.keyword, bid: k.bid };
      }),
      Products: pick("Products", products).map((p) => {
        const c = campaignById(p.campaignId);
        return { marketplace: c?.marketplace ?? "", campaign: c?.name ?? "", code: p.code, name: p.name };
      }),
    };
  };

  const selectedLevel: Level | null = tab !== "Changes history" && tab !== "Marketplaces" && selIds(tab).length > 0 ? tab : null;
  const downloadLabel = selectedLevel
    ? `Download ${selIds(selectedLevel).length} selected ${selectedLevel.toLowerCase()}`
    : "Download all four sheets";

  const download = () => {
    const wb = XLSX.utils.book_new();
    const levels: Level[] = selectedLevel ? [selectedLevel] : ["Marketplaces", "Campaigns", "Keywords", "Products"];
    const data = sheetData(selectedLevel ? { level: selectedLevel, ids: selIds(selectedLevel) } : undefined);
    levels.forEach((l) => {
      const aoa = buildSheet(l, data);
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      ws["!cols"] = aoa[2].map(() => ({ wch: 26 }));
      XLSX.utils.book_append_sheet(wb, ws, l);
    });
    XLSX.writeFile(wb, downloadFileName(BRAND, selectedLevel ?? "All levels", currentRange.to));
  };

  const upload = async (file: File) => {
    setUploadOpen(false);
    const failed = (why: string): HistoryEntry => {
      store.seq += 1;
      return { id: `n${store.seq}`, who: "You", when: nowLabel(), change: `Upload · ${file.name}`, why, before: "—", after: "—", status: "Could not save", marketplace: "" };
    };
    let wb: XLSX.WorkBook;
    try {
      wb = XLSX.read(await file.arrayBuffer());
    } catch {
      commit([], "", [failed("The file could not be read.")]);
      toast.error("This file could not be read. Download the file again and fill in the change columns.");
      return;
    }
    const rowsOf = (name: string) => (wb.Sheets[name] ? readSheetRows(XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: "" }) as unknown[][]) : null);
    const cRows = rowsOf("Campaigns"), kRows = rowsOf("Keywords"), pRows = rowsOf("Products");
    if (!cRows && !kRows && !pRows) {
      commit([], "", [failed("No Campaigns, Keywords or Products sheet was found.")]);
      toast.error("This file has no Campaigns, Keywords or Products sheet. Download the file again and fill in the change columns.");
      return;
    }

    const pending: Pending[] = [];
    const skipped: HistoryEntry[] = [];
    const skip = (change: string, marketplace: string, why: string) => {
      store.seq += 1;
      skipped.push({ id: `n${store.seq}`, who: "You", when: nowLabel(), change, why, before: "—", after: "—", status: "Not applied", marketplace });
    };
    const valueFrom = (r: Record<string, string>, current: number | null): number | "none" | "bad" => {
      if (!r["Change type"] && !r["Value type"] && !r["Value"]) return "none";
      const ct = sheetChangeType(r["Change type"] ?? "");
      const vt = ct === "set" ? "value" : sheetValueType(r["Value type"] ?? "");
      const v = parsePositive(r["Value"] ?? "");
      if (!ct || !vt || v === null || current === null) return "bad";
      const next = applyChange(current, ct, vt, v);
      return next > 0 ? next : "bad";
    };

    (cRows ?? []).forEach((r) => {
      const c = campaigns.find((x) => x.name === r["Campaign"] && (!r["Marketplace"] || x.marketplace === r["Marketplace"]));
      const toggleTo = (r["Pause or turn on"] ?? "").toLowerCase();
      const v = c ? valueFrom(r, c.budget) : "none";
      if (!c) { if (r["Change type"] || toggleTo) skip(`Campaign · ${r["Campaign"]}`, r["Marketplace"] ?? "", "This campaign was not found."); return; }
      if (v === "none" && !toggleTo) return;
      if (!accepts(c.marketplace)) { skip(`Campaign · ${c.name}`, c.marketplace, cannotAccept(c.marketplace)); return; }
      if (v === "bad") skip(`Budget changed · ${c.name}`, c.marketplace, NUMBER_ERROR);
      else if (v !== "none") pending.push({ kind: "budget", id: c.id, value: v });
      if (toggleTo === "pause") { if (c.status === "On") pending.push({ kind: "pause", id: c.id }); else skip(`Campaign paused · ${c.name}`, c.marketplace, "Already paused."); }
      else if (toggleTo === "turn on") { if (c.status === "Paused") pending.push({ kind: "turnOn", id: c.id }); else skip(`Campaign turned on · ${c.name}`, c.marketplace, "Already on."); }
    });

    (kRows ?? []).forEach((r) => {
      const c = campaigns.find((x) => x.name === r["Campaign"]);
      const k = c && keywords.find((x) => x.campaignId === c.id && x.keyword === r["Keyword"] && !x.removing);
      const act = (r["Add or remove"] ?? "").toLowerCase();
      const label = `"${r["Keyword"]}" (${r["Campaign"]})`;
      const v = k ? valueFrom(r, k.bid) : "none";
      if (v === "none" && !act) return;
      if (!c) { skip(`Keyword · ${label}`, r["Marketplace"] ?? "", "This campaign was not found."); return; }
      if (!accepts(c.marketplace)) { skip(`Keyword · ${label}`, c.marketplace, cannotAccept(c.marketplace)); return; }
      if (act === "add") {
        if (k) skip(`Keyword added · ${label}`, c.marketplace, "Already in this campaign.");
        else if (r["Keyword"]) pending.push({ kind: "addKeyword", campaignId: c.id, keyword: r["Keyword"], bid: bidUnit(c.marketplace).readOnly ? null : parsePositive(r["Bid (₹)"] ?? "") });
        return;
      }
      if (!k) { skip(`Keyword · ${label}`, c.marketplace, "This keyword was not found."); return; }
      if (act === "remove") { pending.push({ kind: "removeKeyword", id: k.id }); return; }
      if (bidUnit(c.marketplace).readOnly) skip(`Bid changed · ${label}`, c.marketplace, ZEPTO_BID_NOTE);
      else if (v === "bad") skip(`Bid changed · ${label}`, c.marketplace, NUMBER_ERROR);
      else if (v !== "none") pending.push({ kind: "bid", id: k.id, value: v });
    });

    (pRows ?? []).forEach((r) => {
      const c = campaigns.find((x) => x.name === r["Campaign"]);
      if (!r["Product code"] && !r["Product"]) return;
      if (c && products.some((p) => p.campaignId === c.id && p.code === r["Product code"])) return;
      const label = `${r["Product"] || r["Product code"]} (${r["Campaign"]})`;
      if (!c) { skip(`Product added · ${label}`, r["Marketplace"] ?? "", "This campaign was not found."); return; }
      if (!accepts(c.marketplace)) { skip(`Product added · ${label}`, c.marketplace, cannotAccept(c.marketplace)); return; }
      pending.push({ kind: "addProduct", campaignId: c.id, code: r["Product code"], name: r["Product"] || r["Product code"] });
    });

    commit(pending, "", skipped);
    if (skipped.length) toast.message(`${skipped.length} ${skipped.length === 1 ? "row was" : "rows were"} not applied. See Changes history for the reason.`);
    else if (!pending.length) toast.message("No changes were found in this file.");
  };

  /* ── Rendering ── */

  const lastChangeCell = (key: string) => (
    <td className="py-2.5 pr-3 text-right text-[11px] text-muted-foreground whitespace-nowrap">{lastChange[key] ?? "—"}</td>
  );

  const bulkBar = (l: string, actions: React.ReactNode) =>
    selIds(l).length > 0 && (
      <div className="flex items-center gap-2 px-3 py-2 mb-3 rounded-xl bg-primary/5 border border-primary/20">
        <span className="text-xs text-foreground mr-1">{selIds(l).length} selected</span>
        {actions}
        <button onClick={() => clearSel(l)} className="ml-auto text-[11px] text-muted-foreground hover:text-foreground">Clear</button>
      </div>
    );

  const { rows: dRows, ineligible: dIneligible } = dialogRows();
  const addKwCampaign = addKw ? campaignById(addKw.campaignId) : undefined;
  const addKwList = addKw ? Array.from(new Set(addKw.text.split("\n").map((s) => s.trim()).filter(Boolean))) : [];
  const addKwBidLocked = addKwCampaign ? bidUnit(addKwCampaign.marketplace).readOnly : false;
  const addKwBid = addKw && addKw.bid.trim() !== "" ? parsePositive(addKw.bid) : null;
  const addKwBidError = !!addKw && !addKwBidLocked && addKw.bid.trim() !== "" && addKwBid === null;
  const editableCampaigns = campaigns.filter((c) => accepts(c.marketplace));
  const addProdOptions = addProd
    ? PRODUCT_CATALOG.filter((p) => !products.some((x) => x.campaignId === addProd.campaignId && x.code === p.code))
    : [];

  return (
    <PanelCard title="Manage campaigns" delay={0.18}>
      <div className="flex items-center justify-between gap-3 mb-4 border-b border-subtle">
        <div className="flex items-center gap-5">
          {TABS.map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`pb-2 text-xs font-medium border-b-2 -mb-px transition-colors ${
                tab === t ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 pb-2">
          {tab === "Keywords" && (
            <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => setAddKw({ campaignId: editableCampaigns[0]?.id ?? "", text: "", bid: "" })}>
              <Plus size={13} className="mr-1" /> Add keywords
            </Button>
          )}
          {tab === "Products" && (
            <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => setAddProd({ campaignId: editableCampaigns[0]?.id ?? "", code: "" })}>
              <Plus size={13} className="mr-1" /> Add product to campaign
            </Button>
          )}
          <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => setUploadOpen(true)}>
            <Upload size={13} className="mr-1" /> Upload changes
          </Button>
        </div>
      </div>

      {tab === "Marketplaces" && (
        <table className="w-full text-xs">
          <thead>
            <tr className="text-muted-foreground border-b border-subtle">
              <th className={th}>Marketplace</th>
              <th className={thr}>Campaigns</th>
              <th className={thr}>On</th>
              <th className={thr}>Daily budget</th>
              <th className={`${thr} pr-3`}>Changes</th>
            </tr>
          </thead>
          <tbody>
            {MARKETPLACES.map((m) => {
              const own = campaigns.filter((c) => c.marketplace === m.name);
              return (
                <tr key={m.name} className="border-b border-subtle last:border-0">
                  <td className="py-2.5 text-foreground">{m.name}</td>
                  <td className="py-2.5 text-right font-mono text-foreground">{own.length}</td>
                  <td className="py-2.5 text-right font-mono text-foreground">{own.filter((c) => c.status === "On").length}</td>
                  <td className="py-2.5 text-right font-mono text-foreground">{money(own.reduce((s, c) => s + c.budget, 0))}</td>
                  <td className="py-2.5 pr-3 text-right text-muted-foreground">{m.accepts ? "Accepts changes" : "Cannot accept changes yet"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {tab === "Campaigns" && (
        <>
          {bulkBar("Campaigns", (
            <>
              <Button size="sm" className="h-7 text-[11px]" onClick={() => setChangeDialog("budget")}>Change budget</Button>
              {pausable.length > 0 && (
                <Button variant="outline" size="sm" className="h-7 text-[11px]" onClick={() => { commit(pausable.map((c) => ({ kind: "pause" as const, id: c.id }))); clearSel("Campaigns"); }}>
                  Pause ({pausable.length})
                </Button>
              )}
              {startable.length > 0 && (
                <Button variant="outline" size="sm" className="h-7 text-[11px]" onClick={() => { commit(startable.map((c) => ({ kind: "turnOn" as const, id: c.id }))); clearSel("Campaigns"); }}>
                  Turn on ({startable.length})
                </Button>
              )}
            </>
          ))}
          <table className="w-full text-xs">
            <thead>
              <tr className="text-muted-foreground border-b border-subtle">
                <th className="w-8 py-2">
                  <Checkbox aria-label="Select all campaigns" checked={selIds("Campaigns").length === campaigns.length} onCheckedChange={() => toggleAll("Campaigns", campaigns.map((c) => c.id))} />
                </th>
                <th className={th}>Campaign</th>
                <th className={th}>Marketplace</th>
                <th className={th}>Status</th>
                <th className={thr}>Daily budget</th>
                <th className={thr}>Spend</th>
                <th className={thr}>ROAS</th>
                <th className={`${thr} pr-3`}>Last change</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.map((c) => (
                <tr key={c.id} className="border-b border-subtle last:border-0">
                  <td className="py-2.5"><Checkbox aria-label={`Select ${c.name}`} checked={selIds("Campaigns").includes(c.id)} onCheckedChange={() => toggle("Campaigns", c.id)} /></td>
                  <td className="py-2.5 text-foreground">{c.name}</td>
                  <td className="py-2.5 text-muted-foreground">{c.marketplace}</td>
                  <td className="py-2.5 text-foreground">{c.status}</td>
                  <td className="py-2.5 text-right">
                    <MoneyCell now={c.budget} draft={drafts[`budget:${c.id}`]} editable={accepts(c.marketplace)} label={`Daily budget for ${c.name}`} onDraft={(v) => setDraft(`budget:${c.id}`, v)} />
                  </td>
                  <td className="py-2.5 text-right font-mono text-muted-foreground">{c.spend}</td>
                  <td className="py-2.5 text-right font-mono text-muted-foreground">{c.roas}</td>
                  {lastChangeCell(`c:${c.id}`)}
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {tab === "Keywords" && (
        <>
          {bulkBar("Keywords", (
            <>
              <Button size="sm" className="h-7 text-[11px]" onClick={() => setChangeDialog("bid")}>Change bid</Button>
              {removable.length > 0 && (
                <Button variant="outline" size="sm" className="h-7 text-[11px]" onClick={() => setConfirmRemove(true)}>Remove keywords</Button>
              )}
            </>
          ))}
          <table className="w-full text-xs">
            <thead>
              <tr className="text-muted-foreground border-b border-subtle">
                <th className="w-8 py-2">
                  <Checkbox aria-label="Select all keywords" checked={selIds("Keywords").length === keywords.length} onCheckedChange={() => toggleAll("Keywords", keywords.map((k) => k.id))} />
                </th>
                <th className={th}>Keyword</th>
                <th className={th}>Marketplace</th>
                <th className={thr}>Bid</th>
                <th className={`${thr} pr-3`}>Last change</th>
              </tr>
            </thead>
            <tbody>
              {keywords.map((k) => {
                const c = campaignById(k.campaignId);
                const mp = c?.marketplace ?? "";
                const unit = bidUnit(mp);
                return (
                  <tr key={k.id} className={`border-b border-subtle last:border-0 ${k.removing ? "opacity-50" : ""}`}>
                    <td className="py-2.5 align-top"><Checkbox aria-label={`Select ${k.keyword}`} checked={selIds("Keywords").includes(k.id)} onCheckedChange={() => toggle("Keywords", k.id)} /></td>
                    <td className="py-2.5">
                      <p className={`text-foreground ${k.removing ? "line-through" : ""}`}>{k.keyword}</p>
                      <p className="text-[10px] text-muted-foreground">{c?.name}</p>
                    </td>
                    <td className="py-2.5 text-muted-foreground align-top">{mp}</td>
                    <td className="py-2.5 text-right align-top">
                      <MoneyCell now={k.bid} draft={drafts[`bid:${k.id}`]} editable={!unit.readOnly && accepts(mp) && !k.removing} label={`Bid for ${k.keyword}`} onDraft={(v) => setDraft(`bid:${k.id}`, v)} />
                      {unit.readOnly ? (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <p tabIndex={0} className="text-[10px] text-muted-foreground underline decoration-dotted cursor-help">{unit.label}</p>
                          </TooltipTrigger>
                          <TooltipContent className="text-xs">{ZEPTO_BID_NOTE}</TooltipContent>
                        </Tooltip>
                      ) : (
                        <p className="text-[10px] text-muted-foreground">{unit.label}</p>
                      )}
                    </td>
                    {lastChangeCell(`k:${k.id}`)}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      )}

      {tab === "Products" && (
        <>
          {bulkBar("Products", null)}
          <table className="w-full text-xs">
            <thead>
              <tr className="text-muted-foreground border-b border-subtle">
                <th className="w-8 py-2">
                  <Checkbox aria-label="Select all products" checked={selIds("Products").length === products.length} onCheckedChange={() => toggleAll("Products", products.map((p) => p.id))} />
                </th>
                <th className={th}>Product</th>
                <th className={th}>Code</th>
                <th className={th}>Marketplace</th>
                <th className={`${thr} pr-3`}>Last change</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const c = campaignById(p.campaignId);
                return (
                  <tr key={p.id} className="border-b border-subtle last:border-0">
                    <td className="py-2.5 align-top"><Checkbox aria-label={`Select ${p.name} in ${c?.name}`} checked={selIds("Products").includes(p.id)} onCheckedChange={() => toggle("Products", p.id)} /></td>
                    <td className="py-2.5">
                      <p className="text-foreground">{p.name}</p>
                      <p className="text-[10px] text-muted-foreground">{c?.name}</p>
                    </td>
                    <td className="py-2.5 font-mono text-muted-foreground align-top">{p.code}</td>
                    <td className="py-2.5 text-muted-foreground align-top">{c?.marketplace}</td>
                    {lastChangeCell(`p:${p.id}`)}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      )}

      {tab === "Changes history" && (
        history.length === 0 ? (
          <p className="text-xs text-muted-foreground py-8 text-center">{HISTORY_EMPTY}</p>
        ) : (
          <table className="w-full text-xs">
            <thead>
              <tr className="text-muted-foreground border-b border-subtle">
                <th className={th}>Who</th>
                <th className={th}>When</th>
                <th className={th}>Change</th>
                <th className={th}>Before → After</th>
                <th className={`${thr} pr-3`}>Status</th>
              </tr>
            </thead>
            <tbody>
              {history.map((h) => (
                <tr key={h.id} className="border-b border-subtle last:border-0 align-top">
                  <td className="py-2.5 text-foreground whitespace-nowrap pr-3">{h.who}</td>
                  <td className="py-2.5 font-mono text-muted-foreground whitespace-nowrap pr-3">{h.when}</td>
                  <td className="py-2.5 pr-3">
                    <p className="text-foreground">{h.change}</p>
                    {h.why && <p className="text-[10px] text-muted-foreground">{h.why}</p>}
                  </td>
                  <td className="py-2.5 font-mono text-foreground whitespace-nowrap pr-3">{h.before} → {h.after}</td>
                  <td className="py-2.5 pr-3 text-right text-foreground whitespace-nowrap">{statusOf(h)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )
      )}

      {draftCount > 0 && createPortal(
        <div
          role="status"
          className="fixed bottom-4 right-7 z-40 flex items-center gap-3 px-4 py-2.5 rounded-xl border border-border-visible bg-surface-1 shadow-lg"
          style={{ left: SIDEBAR_WIDTH + 28 }}
        >
          <span className="text-xs text-foreground">{draftCount} unsaved {draftCount === 1 ? "change" : "changes"}</span>
          <Button variant="outline" size="sm" className="ml-auto h-8 text-xs" onClick={() => setDrafts({})}>Discard</Button>
          <Button size="sm" className="h-8 text-xs" onClick={saveDrafts}>Save changes</Button>
        </div>,
        document.body,
      )}

      {changeDialog && (
        <ChangeValueDialog
          kind={changeDialog}
          rows={dRows}
          ineligible={dIneligible}
          onCancel={() => setChangeDialog(null)}
          onSave={(changes, why) => {
            const kind = changeDialog;
            commit(changes.map((c) => ({ kind, id: c.id, value: c.value })), why);
            setDrafts((d) => { const n = { ...d }; changes.forEach((c) => delete n[`${kind}:${c.id}`]); return n; });
            clearSel(kind === "budget" ? "Campaigns" : "Keywords");
            setChangeDialog(null);
          }}
        />
      )}

      <Dialog open={confirmRemove} onOpenChange={(o) => !o && setConfirmRemove(false)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="text-base">Remove keywords</DialogTitle></DialogHeader>
          <p className="text-sm text-foreground">{removeConfirmText(removable.length)}</p>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setConfirmRemove(false)}>Cancel</Button>
            <Button size="sm" variant="destructive" onClick={() => {
              commit(removable.map((k) => ({ kind: "removeKeyword" as const, id: k.id })));
              clearSel("Keywords");
              setConfirmRemove(false);
            }}>
              Remove ({removable.length})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!addKw} onOpenChange={(o) => !o && setAddKw(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="text-base">Add keywords</DialogTitle></DialogHeader>
          {addKw && (
            <div className="space-y-3">
              <div>
                <label className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">Campaign</label>
                <Select value={addKw.campaignId} onValueChange={(v) => setAddKw({ ...addKw, campaignId: v })}>
                  <SelectTrigger className="h-9 text-xs mt-1" aria-label="Campaign"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {editableCampaigns.map((c) => <SelectItem key={c.id} value={c.id}>{c.name} · {c.marketplace}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">Keywords, one per line</label>
                <Textarea value={addKw.text} onChange={(e) => setAddKw({ ...addKw, text: e.target.value })} aria-label="Keywords" className="mt-1 text-xs min-h-[90px]" />
              </div>
              {!addKwBidLocked && (
                <div>
                  <label className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                    Bid (₹ {addKwCampaign ? bidUnit(addKwCampaign.marketplace).label : ""}), optional
                  </label>
                  <Input value={addKw.bid} onChange={(e) => setAddKw({ ...addKw, bid: e.target.value })} inputMode="decimal" aria-label="Bid" className={`h-9 text-xs mt-1 font-mono ${addKwBidError ? "border-sw-red" : ""}`} />
                  {addKwBidError && <p className="text-[11px] text-sw-red mt-1">{NUMBER_ERROR}</p>}
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setAddKw(null)}>Cancel</Button>
            <Button size="sm" disabled={!addKw?.campaignId || addKwList.length === 0 || addKwBidError} onClick={() => {
              if (!addKw) return;
              commit(addKwList.map((keyword) => ({ kind: "addKeyword" as const, campaignId: addKw.campaignId, keyword, bid: addKwBidLocked ? null : addKwBid })));
              setAddKw(null);
            }}>
              Add keywords ({addKwList.length})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!addProd} onOpenChange={(o) => !o && setAddProd(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="text-base">Add product to campaign</DialogTitle></DialogHeader>
          {addProd && (
            <div className="space-y-3">
              <div>
                <label className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">Campaign</label>
                <Select value={addProd.campaignId} onValueChange={(v) => setAddProd({ campaignId: v, code: "" })}>
                  <SelectTrigger className="h-9 text-xs mt-1" aria-label="Campaign"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {editableCampaigns.map((c) => <SelectItem key={c.id} value={c.id}>{c.name} · {c.marketplace}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">Product</label>
                <Select value={addProd.code} onValueChange={(v) => setAddProd({ ...addProd, code: v })}>
                  <SelectTrigger className="h-9 text-xs mt-1" aria-label="Product"><SelectValue placeholder="Choose a product" /></SelectTrigger>
                  <SelectContent>
                    {addProdOptions.map((p) => <SelectItem key={p.code} value={p.code}>{p.name} · {p.code}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setAddProd(null)}>Cancel</Button>
            <Button size="sm" disabled={!addProd?.campaignId || !addProd?.code} onClick={() => {
              const p = PRODUCT_CATALOG.find((x) => x.code === addProd?.code);
              if (!addProd || !p) return;
              commit([{ kind: "addProduct", campaignId: addProd.campaignId, code: p.code, name: p.name }]);
              setAddProd(null);
            }}>
              Add product
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <UploadChangesDialog
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        downloadLabel={downloadLabel}
        blocked={MARKETPLACES.filter((m) => !m.accepts).map((m) => m.name)}
        onDownload={download}
        onUpload={upload}
      />
    </PanelCard>
  );
};

export default CampaignManageWorkspace;
