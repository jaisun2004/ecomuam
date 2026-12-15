import React from "react";

interface KPICardProps {
  title: string;
  value: string;
  delta: string;
  deltaType: "positive" | "negative" | "neutral" | "warning";
  sub: string;
  accentColor: string; // kept for callers; the suite style has no coloured top border
  sparkline?: React.ReactNode;
  delay?: number;
}

const deltaColors = {
  positive: "text-sw-green",
  negative: "text-sw-red",
  neutral: "text-muted-foreground",
  warning: "text-sw-amber",
};

const KPICard: React.FC<KPICardProps> = ({ title, value, delta, deltaType, sub, sparkline, delay = 0 }) => {
  return (
    <div
      className="bg-surface-1 border border-subtle rounded-2xl p-5 relative overflow-hidden opacity-0 animate-fade-slide-in"
      style={{ animationDelay: `${delay}s` }}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm text-muted-foreground mb-2">{title}</p>
          <p className="font-display font-semibold text-[28px] leading-8 tracking-tight text-foreground">{value}</p>
          <span className={`inline-block mt-2 font-mono text-xs font-medium ${deltaColors[deltaType]}`}>
            {delta}
          </span>
          <p className="text-[11px] text-muted-foreground mt-2">{sub}</p>
        </div>
        {sparkline && <div className="flex-shrink-0 ml-2">{sparkline}</div>}
      </div>
    </div>
  );
};

export default KPICard;
