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
export const SIDEBAR_WIDTH = 256;

interface SidebarProps {
  active: string;
  onChange: (id: string) => void;
}

const itemClass = (isActive: boolean) =>
  `relative flex w-full items-center gap-3 px-3 py-2 rounded-lg transition-colors duration-200 flex-shrink-0 text-left text-sidebar-foreground ${
    isActive ? "bg-sidebar-accent" : "hover:bg-sidebar-foreground/10"
  }`;

const Sidebar: React.FC<SidebarProps> = ({ active, onChange }) => {
  const renderItem = (item: typeof cockpitItem) => {
    const Icon = item.icon;
    return (
      <button
        key={item.id}
        onClick={() => onChange(item.id)}
        title={item.label}
        aria-label={item.label}
        className={itemClass(active === item.id)}
      >
        <Icon size={18} strokeWidth={1.75} className="flex-shrink-0" />
        <span className="text-sm font-medium truncate">{item.label}</span>
        {item.notify && <span className="absolute top-1/2 -translate-y-1/2 right-3 w-2 h-2 rounded-full bg-destructive" />}
      </button>
    );
  };

  return (
    <div
      className="fixed left-0 top-0 bottom-0 bg-sidebar bg-sidebar-gradient text-sidebar-foreground flex flex-col z-50"
      style={{ width: SIDEBAR_WIDTH }}
    >
      <div className="flex items-center flex-shrink-0 px-4 py-3 border-b border-sidebar-border">
        <div
          className="rounded-lg bg-card flex items-center justify-center cursor-pointer overflow-hidden h-11 px-2 flex-1"
          onClick={() => onChange("cockpit")}
        >
          <img src={mfilteritLogo.url} alt="mFilterIt" className="h-9 w-full object-contain" />
        </div>
      </div>

      <div className="flex-1 flex flex-col gap-0.5 px-4 py-4 overflow-y-auto overflow-x-hidden">
        {renderItem(cockpitItem)}

        {navSections.map((section) => (
          <React.Fragment key={section.label}>
            <p className="font-label text-[11px] text-sidebar-muted tracking-wider uppercase px-2 pt-5 pb-1.5 flex-shrink-0">
              {section.label}
            </p>
            {section.items.map((item) => renderItem(item))}
          </React.Fragment>
        ))}
      </div>

      <div className="px-4 py-3 flex-shrink-0 border-t border-sidebar-border">
        <button
          onClick={() => onChange("account")}
          title="Account"
          aria-label="Account"
          className={itemClass(active === "account")}
        >
          <User size={18} strokeWidth={1.75} />
          <span className="text-sm font-medium">Account</span>
        </button>
      </div>
    </div>
  );
};

export default Sidebar;
