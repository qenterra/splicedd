import { useEffect, useState } from "react";
import { Button, Popover, PopoverContent, PopoverDialog, toast } from "@heroui/react";
import { Check, Download } from "lucide-react";

import { cfg } from "../../config";
import { enqueuePack, importLegacyPack, toggleManualDownloaded, useDownloadQueue, verifyPackDownloads } from "../../downloadQueue";
import { IN_TAURI } from "../../native";
import { isPackDownloaded, PackDownloadSelection } from "../../packBatch";
import { SpliceSamplePack } from "../../splice/api";

const OPTIONS: { selection: PackDownloadSelection, label: string }[] = [
  { selection: "all", label: "Entire pack" },
  { selection: "loop", label: "Loops only" },
  { selection: "oneshot", label: "One-shots only" }
];

export default function PackDownloadButton({ pack, compact = false }: { pack: SpliceSamplePack, compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const jobs = useDownloadQueue();
  const destination = cfg().sampleDir.trim();
  const downloaded = isPackDownloaded(pack, "all", destination, jobs);
  const marked = jobs.some(job => job.pack.uuid == pack.uuid && job.destination == destination && job.manual);
  const pending = jobs.find(job => job.pack.uuid == pack.uuid && job.destination == destination &&
    (job.status == "queued" || job.status == "downloading" || job.status == "paused"));
  const completed = jobs.filter(job => job.pack.uuid == pack.uuid && job.destination == destination &&
    job.status == "downloaded").map(job => job.id).join(",");

  useEffect(() => {
    if (!completed || !IN_TAURI) return;
    const verify = () => { void verifyPackDownloads(pack, destination); };
    verify();
    window.addEventListener("focus", verify);
    return () => window.removeEventListener("focus", verify);
  }, [completed, pack.uuid, destination]);

  useEffect(() => {
    if (!completed && IN_TAURI) void importLegacyPack(pack, destination);
  }, [completed, pack.uuid, destination]);

  async function add(selection: PackDownloadSelection) {
    if (!IN_TAURI) return;
    setOpen(false);
    try {
      const added = await enqueuePack(pack, selection);
      if (added) toast.success("Added to downloads", { description: `${pack.name} is in the queue.` });
      else toast.info("Already in the queue");
    }
    catch (err) {
      toast.danger("Couldn't add download", { description: err instanceof Error ? err.message : String(err) });
    }
  }

  async function toggleMark() {
    setOpen(false);
    try { await toggleManualDownloaded(pack); }
    catch (err) { toast.danger("Couldn't update download mark", { description: String(err) }); }
  }

  return (
    <Popover isOpen={open} onOpenChange={setOpen}>
      <Button size="sm" variant="secondary" isDisabled={!IN_TAURI} className={compact ? "w-full" : "shrink-0"}
        aria-label={`Download options for ${pack.name}`}>
        {downloaded ? <Check className="size-4" /> : <Download className="size-4" />}
        {downloaded ? "Downloaded" : pending?.status == "paused" ? "Paused" : pending ? "Queued" : "Download"}
      </Button>
      <PopoverContent placement="bottom">
        <PopoverDialog className="p-2 flex flex-col gap-1 min-w-48">
          {OPTIONS.map(({ selection, label }) => {
            const done = isPackDownloaded(pack, selection, destination, jobs);
            return <Button key={selection} size="sm" variant="ghost" className="justify-start"
              onClick={() => add(selection)}>
              {done ? <Check className="size-4" /> : <Download className="size-4" />}
              {label}{done ? " · Downloaded" : ""}
            </Button>;
          })}
          {(!downloaded || marked) &&
            <Button size="sm" variant="ghost" className="justify-start" onClick={toggleMark}>
              <Check className="size-4" />{marked ? "Remove manual mark" : "Mark pack as downloaded"}
            </Button>}
        </PopoverDialog>
      </PopoverContent>
    </Popover>
  );
}
