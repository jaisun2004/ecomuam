import React from "react";
import { LayoutGrid, ShoppingCart, Search, BarChart2, Radio, User, Package, DollarSign, Eye, Zap, CalendarDays, FileText, Target, Tv, Shield, Gauge, PieChart, FileCheck, Settings, Database, LayoutList, MapPin, Lightbulb, KeyRound, ClipboardCheck, Trophy, Sparkles, ScrollText, ClipboardList, Image as ImageIcon, ShieldCheck, TrendingUp } from "lucide-react";
import mfilteritLogo from "@/assets/mfilterit-logo.png.asset.json";


const cockpitItem = { id: "cockpit", icon: Gauge, label: "Central Cockpit", notify: false };

const navSections = [
  {
    label: "INSIGHTS",
    items: [
      { id: "availability", icon: Package, label: "Availability", notify: false },
      { id: "pricing", icon: DollarSign, label: "Pricing", notify: false },
      { id: "marketshare", icon: TrendingUp, label: "Rank & Market Share", notify: false },
      { id: "keywordanalysis", icon: KeyRound, label: "Keyword Analysis", notify: false },
      { id: "contentaudit", icon: FileCheck, label: "Content Quality Score", notify: false },
    ],
  },
  {
    label: "CAMPAIGNS",
    items: [
      { id: "campaigns", icon: ShoppingCart, label: "Campaign Manager", notify: true },
    ],
  },
  {
    label: "OPTIMISATION",
    items: [
      { id: "recommendations", icon: Sparkles, label: "Recommendations", notify: true },
      { id: "budget", icon: Zap, label: "Budget Optimiser", notify: false },
      { id: "manualentry", icon: ClipboardList, label: "Manual Data Entry", notify: false },
    ],
  },
  {
    label: "CONFIGURATIONS",
    items: [
      { id: "guardrails", icon: Shield, label: "Guardrails", notify: false },
      { id: "taxonomy", icon: Settings, label: "Taxonomy Config", notify: false },
      { id: "crawling", icon: Database, label: "Crawling Inputs", notify: false },
    ],
  },
  {
    label: "GOVERNANCE",
    items: [
      { id: "governance", icon: ShieldCheck, label: "Overview", notify: true },
      { id: "governance-rules", icon: ScrollText, label: "Rules", notify: false },
      { id: "governance-plans", icon: ClipboardList, label: "Approved Plans", notify: false },
      { id: "governance-audit", icon: FileCheck, label: "Campaign Audit", notify: true },
      { id: "governance-creative", icon: ImageIcon, label: "Creative Compliance", notify: true },
    ],
  },
  {
    label: "REPORTS",
    items: [
      { id: "reports", icon: BarChart2, label: "Reports", notify: false },
      { id: "alerts", icon: Radio, label: "Alerts", notify: true },
    ],
  },
];

/** The sidebar is always fully open: one fixed width on every screen, no collapse. */
export const SIDEBAR_WIDTH = 220;

interface SidebarProps {
  active: string;
  onChange: (id: string) => void;
}

const Sidebar: React.FC<SidebarProps> = ({ active, onChange }) => {
  const renderItem = (item: typeof cockpitItem, isCockpit = false) => {
    const Icon = item.icon;
    const isActive = active === item.id;
    return (
      <button
        key={item.id}
        onClick={() => onChange(item.id)}
        title={item.label}
        aria-label={item.label}
        className={`relative flex items-center gap-3 px-3 py-2 rounded-xl transition-colors duration-200 flex-shrink-0 text-left ${
          isActive ? "bg-white/20 text-white" : "text-white/60 hover:bg-white/10 hover:text-white"
        }`}
      >
        <Icon size={16} className="flex-shrink-0" />
        <span className={`text-[12px] font-medium truncate ${isCockpit && !isActive ? "text-white/80" : ""}`}>{item.label}</span>
        {item.notify && <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-destructive" />}
      </button>
    );
  };

  return (
    <div
      className="fixed left-0 top-0 bottom-0 bg-sidebar border-r border-sidebar-border flex flex-col py-4 z-50 overflow-y-auto overflow-x-hidden"
      style={{ width: SIDEBAR_WIDTH }}
    >
      <div className="flex items-center mb-4 flex-shrink-0 px-4">
        <div
          className="rounded-xl bg-white flex items-center justify-center cursor-pointer flex-shrink-0 overflow-hidden h-11 px-2 flex-1"
          onClick={() => onChange("cockpit")}
        >
          <img src={mfilteritLogo.url} alt="mFilterIt" className="h-9 w-full object-contain" />
        </div>
      </div>

      <div className="flex-1 flex flex-col gap-0.5 px-3">
        {renderItem(cockpitItem, true)}
        <div className="h-px bg-white/10 flex-shrink-0 my-2" />

        {navSections.map((section, si) => (
          <React.Fragment key={section.label}>
            {si > 0 && <div className="h-px bg-white/10 flex-shrink-0 my-2" />}
            <p className="text-[10px] font-mono text-white/40 tracking-widest uppercase px-2 py-1.5 flex-shrink-0">
              {section.label}
            </p>
            {section.items.map((item) => renderItem(item))}
          </React.Fragment>
        ))}
      </div>

      <div className="px-3 pt-2 flex-shrink-0">
        <div className="h-px bg-white/10 mb-2" />
        <button
          onClick={() => onChange("account")}
          title="Account"
          aria-label="Account"
          className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl transition-colors duration-200 ${
            active === "account" ? "bg-white/20 text-white" : "text-white/60 hover:bg-white/10 hover:text-white"
          }`}
        >
          <User size={16} />
          <span className="text-[12px] font-medium">Account</span>
        </button>
      </div>
    </div>
  );
};

export default Sidebar;
