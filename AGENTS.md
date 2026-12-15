
- Campaign Manager change rules (limits, number validation, save wording, bid units, sheet layout) live in `src/lib/campaign-changes.ts` with tests in `src/test/campaign-changes.test.ts`; UI in `src/views/campaign-manage/` only renders them. Why: one tested source for rules the owner cares about.
- The sidebar width comes from `SIDEBAR_WIDTH` in `src/components/Sidebar.tsx`; never hard-code it. Why: the sidebar is fixed-width and other layout offsets must match.
- Brand colours and fonts are tokens in `src/index.css` (mirrored in `tailwind.config.ts`); components use `hsl(var(--primary))` / token classes, never a hard-coded brand purple. `font-mono` is the sans font with tabular digits; `font-label` is the real monospace. Why: one place restyles every screen to match the product suite.
