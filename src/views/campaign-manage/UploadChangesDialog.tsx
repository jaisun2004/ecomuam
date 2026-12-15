import React, { useRef } from "react";
import { Download, Upload } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { LEVEL_RULES, Level } from "@/lib/campaign-changes";

const LEVELS: Level[] = ["Campaigns", "Keywords", "Products", "Marketplaces"];

interface Props {
  open: boolean;
  onClose: () => void;
  downloadLabel: string;
  blocked: string[];
  onDownload: () => void;
  onUpload: (file: File) => void;
}

const UploadChangesDialog: React.FC<Props> = ({ open, onClose, downloadLabel, blocked, onDownload, onUpload }) => {
  const input = useRef<HTMLInputElement>(null);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-base">Upload changes</DialogTitle>
        </DialogHeader>

        <div className="border border-subtle rounded-xl overflow-hidden">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-muted-foreground border-b border-subtle">
                <th className="text-left py-2 pl-3 font-normal w-28">Level</th>
                <th className="text-left py-2 font-normal">You can</th>
                <th className="text-left py-2 pr-3 font-normal">You can't</th>
              </tr>
            </thead>
            <tbody>
              {LEVELS.map((l) => (
                <tr key={l} className="border-b border-subtle last:border-0 align-top">
                  <td className="py-2 pl-3 text-foreground font-medium">{l}</td>
                  <td className="py-2 text-foreground">{LEVEL_RULES[l].can.length ? LEVEL_RULES[l].can.join(", ") : "—"}</td>
                  <td className="py-2 pr-3 text-muted-foreground">{LEVEL_RULES[l].cannot.join(", ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="text-xs">
          <p className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">Marketplaces that cannot accept changes</p>
          <p className="text-foreground mt-1">{blocked.length ? blocked.join(", ") : "None"}</p>
          <p className="text-muted-foreground mt-0.5">Rows on these marketplaces are skipped. Zepto keyword bids cannot be changed.</p>
        </div>

        <input
          ref={input}
          type="file"
          accept=".xlsx"
          className="hidden"
          aria-label="Choose file to upload"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) onUpload(f);
          }}
        />

        <DialogFooter className="sm:justify-between gap-2">
          <Button variant="outline" size="sm" onClick={onDownload}><Download size={13} className="mr-1.5" />{downloadLabel}</Button>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={onClose}>Cancel</Button>
            <Button size="sm" onClick={() => input.current?.click()}><Upload size={13} className="mr-1.5" />Choose file</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default UploadChangesDialog;
