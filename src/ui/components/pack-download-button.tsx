import { friendlyDownloadError, t } from "../../i18n";
import { useEffect, useState } from "react";
import { Button, Popover, PopoverContent, PopoverDialog, toast } from "@heroui/react";
import { Check, Download } from "lucide-react";

import { cfg } from "../../config";
import { enqueuePack, importLegacyPack, useCompletedDownloads, useDownloadQueue, verifyPackDownloads } from "../../download-queue";
import { IN_TAURI } from "../../native";
import { isPackDownloaded, PackDownloadSelection } from "../../pack-batch";
import { SpliceSamplePack } from "../../splice/api";

const OPTIONS: { selection: PackDownloadSelection, label: string }[] = [
  { selection: "all", label: "Entire pack" },
  { selection: "loop", label: "Loops only" },
  { selection: "oneshot", label: "One-shots only" }
];

export default function PackDownloadButton({ pack, compact = false }: { pack: SpliceSamplePack, compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const jobs = useDownloadQueue();
  const completedJobs = useCompletedDownloads();
  const destination = cfg().sampleDir.trim();
  const downloaded = isPackDownloaded(pack, "all", destination, completedJobs, cfg().audioFormat);
  const pending = jobs.find(job => !job.sample && job.pack.uuid == pack.uuid && job.destination == destination &&
    (job.status == "queued" || job.status == "downloading" || job.status == "paused"));
  const completed = completedJobs.filter(job => job.pack.uuid == pack.uuid && job.destination == destination &&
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
      if (added) toast.success(t("Added to downloads"), { description: pack.name });
      else toast.info(t("Already in the queue"));
    }
    catch (err) {
      toast.danger(t("Couldn't add download"), { description: friendlyDownloadError(err instanceof Error ? err.message : String(err)) });
    }
  }

  return (
    <Popover isOpen={open} onOpenChange={setOpen}>
      <Button size="sm" variant="secondary" isDisabled={!IN_TAURI} className={`h-9 rounded-lg px-3 gap-2 justify-center ${compact ? "w-full min-w-0" : "shrink-0"}`}
        aria-label={`${t("Download options")}: ${pack.name}`}>
        {downloaded ? <Check className="size-4" /> : <Download className="size-4" />}
        {t(downloaded ? "Downloaded" : pending?.status == "paused" ? "Paused" : pending ? "Queued" : "Download")}
      </Button>
      <PopoverContent placement="bottom">
        <PopoverDialog className="p-2 flex flex-col gap-1 min-w-48">
          {OPTIONS.map(({ selection, label }) => {
            const done = isPackDownloaded(pack, selection, destination, completedJobs, cfg().audioFormat);
            return <Button key={selection} size="sm" variant="ghost" className="justify-start"
              onClick={() => add(selection)}>
              {done ? <Check className="size-4" /> : <Download className="size-4" />}
              {t(label)}{done ? ` · ${t("Downloaded")}` : ""}
            </Button>;
          })}
        </PopoverDialog>
      </PopoverContent>
    </Popover>
  );
}
