import React, { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  ChangeType, ValueType, NUMBER_ERROR, WHY_MAX, applyChange, changePct, exceedsLimit, limitFor, parsePositive,
} from "@/lib/campaign-changes";
import { money } from "./data";

export type ChangeRow = { id: string; name: string; secondary?: string; now: number };
export type IneligibleRow = { id: string; name: string; secondary?: string; reason: string };

interface Props {
  kind: "budget" | "bid";
  rows: ChangeRow[];
  ineligible: IneligibleRow[];
  onCancel: () => void;
  onSave: (changes: { id: string; value: number }[], why: string) => void;
}

/** One dialog for changing the budget or bid of the selected rows. No second review screen. */
const ChangeValueDialog: React.FC<Props> = ({ kind, rows, ineligible, onCancel, onSave }) => {
  const [changeType, setChangeType] = useState<ChangeType>("raise");
  const [valueType, setValueType] = useState<ValueType>("percent");
  const [raw, setRaw] = useState("");
  const [edited, setEdited] = useState<Record<string, string>>({});
  const [excluded, setExcluded] = useState<Record<string, boolean>>({});
  const [confirmOver, setConfirmOver] = useState(false);
  const [why, setWhy] = useState("");
  const [showIneligible, setShowIneligible] = useState(false);

  const effectiveValueType: ValueType = changeType === "set" ? "value" : valueType;
  const parsed = parsePositive(raw);
  const inputError = raw.trim() !== "" && parsed === null;

  const preview = parsed === null ? [] : rows.map((r) => {
    const base = applyChange(r.now, changeType, effectiveValueType, parsed);
    const typed = edited[r.id];
    const typedValue = typed !== undefined ? parsePositive(typed) : null;
    const isEdited = typed !== undefined && typedValue !== base;
    const next = typed !== undefined ? typedValue : base > 0 ? base : null;
    return {
      ...r, base, next, isEdited,
      text: typed ?? String(base),
      included: !excluded[r.id],
      over: next !== null && exceedsLimit(r.now, next, kind),
    };
  });

  const included = preview.filter((p) => p.included);
  const invalid = included.filter((p) => p.next === null);
  const over = included.filter((p) => p.over);
  const canSave = parsed !== null && included.length > 0 && invalid.length === 0 && (over.length === 0 || confirmOver);
  const count = parsed === null ? rows.filter((r) => !excluded[r.id]).length : included.length;
  const noun = kind === "budget" ? "budget" : "bid";

  const reset = () => setConfirmOver(false);

  return (
    <Dialog open onOpenChange={(o) => !o && onCancel()}>
      <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-base">Change {noun}</DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">Change type</label>
            <Select value={changeType} onValueChange={(v) => { setChangeType(v as ChangeType); setEdited({}); reset(); }}>
              <SelectTrigger className="h-9 text-xs mt-1" aria-label="Change type"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="raise">Raise</SelectItem>
                <SelectItem value="lower">Lower</SelectItem>
                <SelectItem value="set">Set to</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">Value type</label>
            <Select value={effectiveValueType} onValueChange={(v) => { setValueType(v as ValueType); setEdited({}); reset(); }}>
              <SelectTrigger className="h-9 text-xs mt-1" aria-label="Value type"><SelectValue /></SelectTrigger>
              <SelectContent>
                {changeType !== "set" && <SelectItem value="percent">Percentage</SelectItem>}
                <SelectItem value="value">Value (₹)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
              {effectiveValueType === "percent" ? "Percentage" : "Value (₹)"}
            </label>
            <Input
              value={raw}
              onChange={(e) => { setRaw(e.target.value); setEdited({}); reset(); }}
              inputMode="decimal"
              aria-label="Value"
              aria-invalid={inputError}
              className={`h-9 text-xs mt-1 font-mono ${inputError ? "border-sw-red" : ""}`}
            />
            {inputError && <p className="text-[11px] text-sw-red mt-1">{NUMBER_ERROR}</p>}
          </div>
        </div>

        {parsed !== null && (
          <div className="border border-subtle rounded-xl overflow-hidden">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-muted-foreground border-b border-subtle">
                  <th className="w-8 py-2 pl-3" />
                  <th className="text-left py-2 font-normal">Item</th>
                  <th className="text-right py-2 font-normal">Now</th>
                  <th className="text-right py-2 font-normal">New</th>
                  <th className="text-right py-2 pr-3 font-normal">Change %</th>
                </tr>
              </thead>
              <tbody>
                {preview.map((p) => (
                  <tr key={p.id} className={`border-b border-subtle last:border-0 ${p.included ? "" : "opacity-50"}`}>
                    <td className="py-2 pl-3 align-top">
                      <Checkbox
                        checked={p.included}
                        aria-label={`Include ${p.name}`}
                        onCheckedChange={(v) => setExcluded((e) => ({ ...e, [p.id]: !v }))}
                      />
                    </td>
                    <td className="py-2 align-top">
                      <p className="text-foreground">{p.name}</p>
                      {p.secondary && <p className="text-[10px] text-muted-foreground">{p.secondary}</p>}
                    </td>
                    <td className="py-2 text-right font-mono text-muted-foreground align-top">{money(p.now)}</td>
                    <td className="py-2 text-right align-top">
                      <div className="flex items-center justify-end gap-1.5">
                        {p.isEdited && (
                          <>
                            <span className="text-[10px] text-muted-foreground">Edited</span>
                            <button
                              className="text-[10px] text-primary underline"
                              onClick={() => setEdited((e) => { const n = { ...e }; delete n[p.id]; return n; })}
                            >
                              Reset
                            </button>
                          </>
                        )}
                        <Input
                          value={p.text}
                          disabled={!p.included}
                          inputMode="decimal"
                          aria-label={`New value for ${p.name}`}
                          onChange={(e) => { setEdited((s) => ({ ...s, [p.id]: e.target.value })); }}
                          className={`h-7 w-24 text-right text-xs font-mono ${p.next === null ? "border-sw-red" : ""}`}
                        />
                      </div>
                      {p.next === null && p.included && <p className="text-[10px] text-sw-red mt-0.5">{NUMBER_ERROR}</p>}
                    </td>
                    <td className={`py-2 pr-3 text-right font-mono align-top ${p.over && p.included ? "text-sw-amber font-semibold" : "text-foreground"}`}>
                      {p.next === null ? "—" : `${changePct(p.now, p.next) > 0 ? "+" : ""}${changePct(p.now, p.next)}%`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {over.length > 0 && (
          <div className="rounded-xl border border-sw-amber/30 bg-sw-amber-dim p-3 border-l-2 border-l-sw-amber">
            <p className="text-xs text-foreground">
              {over.length} {over.length === 1 ? "change is" : "changes are"} above the {limitFor(kind)}% {noun} limit.
            </p>
            <label className="flex items-center gap-2 mt-2 text-xs text-foreground cursor-pointer">
              <Checkbox checked={confirmOver} onCheckedChange={(v) => setConfirmOver(!!v)} aria-label="Save them as typed" />
              Save them as typed
            </label>
          </div>
        )}

        {ineligible.length > 0 && (
          <div className="border border-subtle rounded-xl">
            <button
              onClick={() => setShowIneligible((s) => !s)}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground"
              aria-expanded={showIneligible}
            >
              {showIneligible ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
              {ineligible.length} {ineligible.length === 1 ? "row" : "rows"} can't be changed
            </button>
            {showIneligible && (
              <div className="border-t border-subtle divide-y divide-subtle">
                {ineligible.map((r) => (
                  <div key={r.id} className="px-3 py-2 text-xs">
                    <p className="text-foreground">{r.name}</p>
                    {r.secondary && <p className="text-[10px] text-muted-foreground">{r.secondary}</p>}
                    <p className="text-[11px] text-muted-foreground mt-0.5">{r.reason}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div>
          <label className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">Why (optional)</label>
          <Textarea
            value={why}
            maxLength={WHY_MAX}
            onChange={(e) => setWhy(e.target.value.slice(0, WHY_MAX))}
            aria-label="Why"
            className="mt-1 text-xs min-h-[56px]"
          />
          <p className="text-[10px] text-muted-foreground text-right mt-0.5">{why.length}/{WHY_MAX}</p>
        </div>

        <DialogFooter>
          <Button variant="outline" size="sm" onClick={onCancel}>Cancel</Button>
          <Button
            size="sm"
            disabled={!canSave}
            onClick={() => onSave(included.map((p) => ({ id: p.id, value: p.next as number })), why.trim())}
          >
            Update {noun} ({count})
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ChangeValueDialog;
