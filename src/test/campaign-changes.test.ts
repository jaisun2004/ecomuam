import { describe, it, expect } from "vitest";
import {
  parsePositive, applyChange, changePct, exceedsLimit, bidUnit, saveMessage, updatingStatus,
  removeConfirmText, downloadFileName, buildSheet, readSheetRows, LEVEL_RULES, NUMBER_ERROR, HISTORY_EMPTY, ZEPTO_BID_NOTE,
} from "@/lib/campaign-changes";

describe("campaign change rules", () => {
  it("accepts positive numbers only, without signs", () => {
    expect(parsePositive("10")).toBe(10);
    expect(parsePositive("2.5")).toBe(2.5);
    expect(parsePositive("+10")).toBeNull();
    expect(parsePositive("-10")).toBeNull();
    expect(parsePositive("0")).toBeNull();
    expect(parsePositive("")).toBeNull();
    expect(parsePositive("abc")).toBeNull();
    expect(NUMBER_ERROR).toBe("Enter a number above zero.");
  });

  it("raises, lowers and sets by percentage or value", () => {
    expect(applyChange(5000, "raise", "percent", 10)).toBe(5500);
    expect(applyChange(5000, "lower", "percent", 10)).toBe(4500);
    expect(applyChange(5000, "raise", "value", 250)).toBe(5250);
    expect(applyChange(5000, "lower", "value", 250)).toBe(4750);
    expect(applyChange(5000, "set", "value", 6200)).toBe(6200);
    expect(changePct(5000, 5500)).toBe(10);
  });

  it("limits budget changes to 10% and bid changes to 30%", () => {
    expect(exceedsLimit(5000, 5500, "budget")).toBe(false);
    expect(exceedsLimit(5000, 5501, "budget")).toBe(true);
    expect(exceedsLimit(5000, 4400, "budget")).toBe(true);
    expect(exceedsLimit(100, 130, "bid")).toBe(false);
    expect(exceedsLimit(100, 131, "bid")).toBe(true);
    expect(exceedsLimit(100, 69, "bid")).toBe(true);
  });

  it("uses the right bid unit per marketplace and keeps Zepto read-only", () => {
    expect(bidUnit("Blinkit")).toEqual({ label: "per 1,000 views", readOnly: false });
    expect(bidUnit("Instamart")).toEqual({ label: "per 1,000 views", readOnly: false });
    expect(bidUnit("Amazon India")).toEqual({ label: "per click", readOnly: false });
    expect(bidUnit("Zepto")).toEqual({ label: "avg per click", readOnly: true });
    expect(ZEPTO_BID_NOTE).toBe("Zepto reports the average paid per click, not the bid you set.");
  });

  it("words the save message with count, action and marketplace", () => {
    const b = { kind: "budget" as const, marketplace: "Blinkit" };
    expect(saveMessage([b, b, b])).toBe("3 budgets updated. It will be reflected in Blinkit in a short while.");
    expect(saveMessage([{ kind: "bid", marketplace: "Amazon India" }])).toBe("1 bid updated. It will be reflected in Amazon India in a short while.");
    expect(saveMessage([{ kind: "pause", marketplace: "Blinkit" }, { kind: "pause", marketplace: "Instamart" }])).toBe(
      "2 campaigns paused. It will be reflected in Blinkit and Instamart in a short while.",
    );
    expect(updatingStatus("Blinkit")).toBe("Updating in Blinkit");
  });

  it("words the keyword removal confirmation", () => {
    expect(removeConfirmText(4)).toBe("Remove 4 keywords? They will be removed from the campaign in a short while.");
  });

  it("names the download [Brand] [Level] [End Date].xlsx", () => {
    expect(downloadFileName("Parle", "Campaigns", new Date(2026, 2, 30))).toBe("Parle Campaigns 2026-03-30.xlsx");
  });

  it("lays sheets out as note, instructions, headers, then data", () => {
    const data = {
      Marketplaces: [],
      Campaigns: [{ marketplace: "Blinkit", name: "Push", status: "On", budget: 8000 }],
      Keywords: [{ marketplace: "Zepto", campaign: "Push", keyword: "marie", bid: 14 }],
      Products: [],
    };
    const c = buildSheet("Campaigns", data);
    expect(String(c[0][0]).startsWith("Note")).toBe(true);
    expect(c[0]).toHaveLength(1);
    expect(c[2]).toEqual(["Marketplace", "Campaign", "Status", "Daily budget (₹)", "Change type", "Value type", "Value", "Pause or turn on"]);
    expect(c[1]).toHaveLength(c[2].length);
    expect(c[3].slice(0, 4)).toEqual(["Blinkit", "Push", "On", 8000]);
    const k = buildSheet("Keywords", data);
    expect(k[2].slice(-4)).toEqual(["Change type", "Value type", "Value", "Add or remove"]);
    expect(readSheetRows(c)[0]["Campaign"]).toBe("Push");
  });

  it("allows only the listed actions at each level", () => {
    expect(LEVEL_RULES.Campaigns.can).toEqual(["Change budget", "Pause", "Turn on"]);
    expect(LEVEL_RULES.Keywords.can).toEqual(["Change bid", "Add keyword", "Remove keyword"]);
    expect(LEVEL_RULES.Products.can).toEqual(["Add product to campaign"]);
    expect(LEVEL_RULES.Marketplaces.can).toEqual([]);
    expect(HISTORY_EMPTY).toBe("No changes yet. Changes you save appear here.");
  });
});
