import { ReactNode } from "react";
import { Button, InputGroup, InputGroupInput, InputGroupPrefix, Link, ListBox, ListBoxItem, ListBoxItemIndicator, Select, SelectIndicator, SelectPopover, SelectTrigger, SelectValue, Switch, SwitchControl, SwitchThumb, ToggleButton, ToggleButtonGroup } from "@heroui/react";
import { FolderOpen, Wrench } from "lucide-react";
import BrowseButton from "./browse-button";
import { Appearance, AudioFormat, CompressionPreset, ProcessingMode, cfg, mutateCfg, mutateCfgSync, useCfgSyncedState } from "../../config";
import { refreshDarkMode } from "../theming";
import { FIELD_BUTTON_CLASSES } from "../field-styles";
import { refreshDownloadConcurrency } from "../../download-queue";
import { setLanguage, t, type Language } from "../../i18n";

const PROCESSING_MODES: { id: ProcessingMode, name: string, description: string }[] = [
  {
    id: "accurate",
    name: "Accurate",
    description: "Get as close as possible to the timing, level, and attack of the original sample."
  },
  {
    id: "classic",
    name: "Classic (No Trim)",
    description: "Save samples exactly as they were decoded, including the delay they start with."
  },
  {
    id: "classic-trimmed",
    name: "Classic (Trimmed)",
    description: "Save samples as they were decoded, but remove the delay they start with."
  }
];

/**
 * A single settings row: a title with a short description on the left and,
 * optionally, a control (e.g. a switch) on the right and/or a full-width
 * control below (passed as `children`).
 */
function SettingRow({ title, description, control, children }: {
  title: string,
  description: string,
  control?: ReactNode,
  children?: ReactNode
}) {
  return (
    <div className="py-4 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-8">
        <div className="space-y-0.5 min-w-0">
          <h4 className="text-sm font-medium text-foreground">{title}</h4>
          <p className="text-sm text-muted">{description}</p>
        </div>
        {control && <div className="shrink-0">{control}</div>}
      </div>
      {children}
    </div>
  );
}

export default function SettingsPage({ onClose }: { onClose: () => void }) {
  const sampleDir = useCfgSyncedState<string>("sampleDir");
  const processing = useCfgSyncedState<ProcessingMode>("processing");
  const audioFormat = useCfgSyncedState<AudioFormat>("audioFormat");
  const flacCompression = useCfgSyncedState<CompressionPreset>("flacCompression");
  const wavpackCompression = useCfgSyncedState<CompressionPreset>("wavpackCompression");
  const concurrentDownloads = useCfgSyncedState<number>("concurrentDownloads");
  const appearance = useCfgSyncedState<Appearance>("appearance");
  const checkUpdates = useCfgSyncedState<boolean>("checkUpdates");

  async function closeFirstTimeSetup() {
    // Do not dismiss setup until both the folder and configured flag are on
    // disk. mutateCfg waits behind any pending folder write.
    await mutateCfg({ configured: true });
    onClose();
  }

  function changeAppearance(value: Appearance) {
    mutateCfgSync(value, appearance);
    refreshDarkMode();
  }

  return (
    <>
      <header className="flex items-center gap-3">
        <Wrench className="size-5 text-muted" aria-hidden="true" />
        <div className="flex flex-col min-w-0">
          <h1 className="text-lg font-semibold tracking-tight">
            { t(cfg().configured ? "Settings" : "Welcome to Splicedd") }
          </h1>
          <p className="text-sm text-muted">
            { cfg().configured
              ? t("Adjust how Splicedd stores and downloads samples.")
              : t("Tell Splicedd where to keep your samples and you're good to go.") }
          </p>
        </div>
      </header>

      <div className="mt-5">
        <div className="divide-y divide-separator">
          <SettingRow title={t("Language")} description={t("Choose the app language.")} control={
            <Select aria-label={t("Language")} className="w-48" value={cfg().language}
              onChange={value => { void setLanguage(value as Language); }}>
              <SelectTrigger><SelectValue /><SelectIndicator /></SelectTrigger>
              <SelectPopover><ListBox>
                <ListBoxItem id="en" textValue={t("English")}>{t("English")}<ListBoxItemIndicator /></ListBoxItem>
                <ListBoxItem id="ru" textValue="Русский">Русский<ListBoxItemIndicator /></ListBoxItem>
              </ListBox></SelectPopover>
            </Select>
          } />
          <SettingRow
            title={t("Sample folder")}
            description={t("Individual samples and packs are saved here. Drags into your DAW read from this folder.")}
          >
            <div className="flex gap-2 mt-3">
              <InputGroup className="flex-1">
                <InputGroupPrefix>
                  <FolderOpen className="size-4 text-muted" />
                </InputGroupPrefix>
                <InputGroupInput
                  type="text" required
                  aria-label={t("Sample folder")}
                  placeholder={t("Choose a folder for samples")}
                  value={ cfg().sampleDir }
                  onChange={ x => mutateCfgSync(x.target.value, sampleDir) }
                />
              </InputGroup>

              <BrowseButton variant="outline" className={FIELD_BUTTON_CLASSES} directory
                onPick={ x => mutateCfgSync(x, sampleDir) }
              >{t("Browse")}</BrowseButton>
            </div>
          </SettingRow>

          <SettingRow
            title={t("Simultaneous downloads")}
            description={t("Limit concurrent sample transfers across all packs. Running downloads finish when the limit is lowered.")}
            control={<Select aria-label={t("Simultaneous downloads")} className="w-48"
              value={String(cfg().concurrentDownloads)} onChange={value => {
                void mutateCfgSync(Number(value), concurrentDownloads);
                refreshDownloadConcurrency();
              }}>
              <SelectTrigger><SelectValue /><SelectIndicator /></SelectTrigger>
              <SelectPopover><ListBox>
                {[1, 2, 3, 4, 5, 6, 7, 8].map(n =>
                  <ListBoxItem key={n} id={String(n)} textValue={String(n)}>{n}<ListBoxItemIndicator /></ListBoxItem>)}
              </ListBox></SelectPopover>
            </Select>}
          />

          <SettingRow
            title={t("Audio format")}
            description={t("MP3 keeps the original preview. WAV, FLAC and WavPack use the selected processing mode.")}
            control={<Select aria-label={t("Audio format")} value={cfg().audioFormat}
              onChange={x => mutateCfgSync(x as AudioFormat, audioFormat)} className="w-48">
              <SelectTrigger><SelectValue /><SelectIndicator /></SelectTrigger>
              <SelectPopover><ListBox>
                <ListBoxItem id="wav" textValue="WAV">WAV<ListBoxItemIndicator /></ListBoxItem>
                <ListBoxItem id="mp3" textValue="MP3">MP3<ListBoxItemIndicator /></ListBoxItem>
                <ListBoxItem id="flac" textValue="FLAC">FLAC<ListBoxItemIndicator /></ListBoxItem>
                <ListBoxItem id="wv" textValue="WavPack">WavPack<ListBoxItemIndicator /></ListBoxItem>
              </ListBox></SelectPopover>
            </Select>}
          />

          {(cfg().audioFormat == "flac" || cfg().audioFormat == "wv") && <SettingRow
            title={t("Compression")}
            description={t("All presets are lossless. Smaller files take longer to encode.")}
            control={<Select aria-label={t("Compression")} className="w-48"
              value={cfg().audioFormat == "flac" ? cfg().flacCompression : cfg().wavpackCompression}
              onChange={x => mutateCfgSync(x as CompressionPreset, cfg().audioFormat == "flac" ? flacCompression : wavpackCompression)}>
              <SelectTrigger><SelectValue /><SelectIndicator /></SelectTrigger>
              <SelectPopover><ListBox>
                <ListBoxItem id="fast" textValue={t("Fast")}>{t("Fast")}<ListBoxItemIndicator /></ListBoxItem>
                <ListBoxItem id="balanced" textValue={t("Balanced")}>{t("Balanced")}<ListBoxItemIndicator /></ListBoxItem>
                <ListBoxItem id="small" textValue={t("Smaller file")}>{t("Smaller file")}<ListBoxItemIndicator /></ListBoxItem>
              </ListBox></SelectPopover>
            </Select>}
          />}

          <SettingRow
            title={t("Processing")}
            description={ t(PROCESSING_MODES.find(x => x.id == cfg().processing)?.description ?? "") }
            control={
              <Select
                key={cfg().language}
                aria-label={t("Processing")}
                value={ cfg().processing }
                onChange={ x => mutateCfgSync(x as ProcessingMode, processing) }
                className="w-48"
              >
                <SelectTrigger>
                  <SelectValue />
                  <SelectIndicator />
                </SelectTrigger>
                <SelectPopover>
                  <ListBox items={PROCESSING_MODES}>
                    {x => <ListBoxItem id={x.id} textValue={t(x.name)}>{t(x.name)}<ListBoxItemIndicator /></ListBoxItem>}
                  </ListBox>
                </SelectPopover>
              </Select>
            }
          />

          <SettingRow
            title={t("Check for updates")}
            description={t("Ask to update when a new version of Splicedd is available.")}
            control={
              <Switch
                isSelected={ cfg().checkUpdates }
                onChange={ x => mutateCfgSync(x, checkUpdates) }
                aria-label={t("Enable update checks")}
              >
                <SwitchControl><SwitchThumb /></SwitchControl>
              </Switch>
            }
          />

          <SettingRow title={t("Appearance")} description={t("Choose a theme or follow your system settings.")}>
            <ToggleButtonGroup aria-label={t("Appearance")} selectionMode="single" disallowEmptySelection
              selectedKeys={[cfg().appearance]} onSelectionChange={keys => changeAppearance([...keys][0] as Appearance)}
              className="mt-3 flex w-full rounded-full bg-surface-secondary p-1 gap-1">
              <ToggleButton id="system" className="flex-1 rounded-full!">{t("System")}</ToggleButton>
              <ToggleButton id="light" className="flex-1 rounded-full!">{t("Light")}</ToggleButton>
              <ToggleButton id="dark" className="flex-1 rounded-full!">{t("Dark")}</ToggleButton>
            </ToggleButtonGroup>
          </SettingRow>

        </div>
      </div>

      <footer className="mt-6 flex flex-col items-stretch gap-4">
        { !cfg().configured &&
          <Button
            variant="primary"
            isDisabled={cfg().sampleDir.trim() == ""}
            onClick={closeFirstTimeSetup}
          >{t("Get started")}</Button>
        }

        <p className="text-xs text-muted text-center">
          {t("Made with love by")}{" "}<Link className="text-xs" href="https://ascpixi.github.io" target="_blank">ascpixi</Link>
          {" · "}{t("Fork by")}{" "}<Link className="text-xs" href="https://github.com/qenterra" target="_blank">QenTerra</Link>
          {" · "}
          <Link className="text-xs" href="https://github.com/qenterra/splicedd" target="_blank">GitHub</Link>
          {" · "}
          <Link className="text-xs" href="https://github.com/qenterra/splicedd/issues/new" target="_blank">{t("Report an issue")}</Link>
        </p>
      </footer>
    </>
  );
}
