import { isRussian, t } from "../../i18n";
import { useState } from "react";
import { Button, Modal, ModalBackdrop, ModalBody, ModalCloseTrigger, ModalContainer, ModalDialog, ModalFooter, ModalHeader, ModalHeading, ModalIcon } from "@heroui/react";
import { ArrowDownToLine } from "lucide-react";

import { ReleaseNotes, UpdateInfo, disableUpdateChecks, openUpdateRelease, skipUpdate } from "../../updater";
import { createLogger } from "../../log";
import Markdown from "./Markdown";

const log = createLogger("updater");

/**
 * A dialog shown on startup when a newer release of Splicedd is available.
 * Lets the user open the release page, skip the offered version, dismiss the
 * dialog until the next launch, or turn off release checks altogether.
 */
export default function UpdateModal({ update, onDismiss }: {
  update: UpdateInfo,
  onDismiss: () => void
}) {
  const [error, setError] = useState<string | null>(null);

  async function handleUpdate() {
    setError(null);
    try {
      await openUpdateRelease(update);
      onDismiss();
    }
    catch (err) {
      log.error("failed to open release page", { err });
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  function handleSkip() {
    skipUpdate(update);
    onDismiss();
  }

  function handleDisable() {
    disableUpdateChecks();
    onDismiss();
  }

  return (
    <Modal isOpen onOpenChange={open => { if (!open) onDismiss(); }}>
      <ModalBackdrop>
        <ModalContainer size="lg">
          <ModalDialog className="max-h-full min-h-0 max-w-2xl">
            <ModalCloseTrigger aria-label={t("Close")} />

            <ModalHeader className="flex-row items-center gap-3">
              <ModalIcon className="bg-default text-foreground">
                <ArrowDownToLine className="size-5" />
              </ModalIcon>
              <div className="flex flex-col min-w-0">
                <ModalHeading className="text-base font-semibold tracking-tight">
                  {t("Update available")}</ModalHeading>
                <p className="text-sm text-muted">
                  {isRussian() ? `Вышла Splicedd ${update.version}. У вас версия ${update.currentVersion}.` : `Splicedd ${update.version} is out. You're on ${update.currentVersion}.`}
                </p>
              </div>
            </ModalHeader>

            <ModalBody className="flex flex-col gap-4">
              { update.changelog.length > 0 &&
                <Changelog releases={update.changelog} />
              }

              { error != null &&
                <p className="text-sm text-danger">
                  {t("Couldn't open the release page:")} {t("Please try again.")}
                </p>
              }
            </ModalBody>

            <ModalFooter className="flex-col items-stretch gap-4">
              <div className="flex gap-2 justify-center">
                <Button variant="outline" onClick={handleSkip}>
                  {t("Skip this version")}</Button>
                <Button variant="outline" onClick={onDismiss}>
                  {t("Later")}</Button>
                <Button variant="primary" onClick={handleUpdate}>
                  {t("Open release page")}</Button>
              </div>

              <button
                type="button"
                onClick={handleDisable}
                className="text-xs text-muted text-center underline underline-offset-2
                           cursor-pointer hover:text-foreground transition-colors"
              >
                {t("Don't ask about updates again")}</button>
            </ModalFooter>
          </ModalDialog>
        </ModalContainer>
      </ModalBackdrop>
    </Modal>
  );
}

/**
 * Renders the release notes for one or more versions in a scrollable list,
 * newest first. Each version is labelled only when more than one is shown, so
 * a single update doesn't repeat the version already named in the header.
 */
function Changelog({ releases }: { releases: ReleaseNotes[] }) {
  return (
    <div className="flex flex-col gap-4 max-h-72 overflow-y-auto rounded-lg
                    bg-default/40 px-4 py-3 text-sm">
      { releases.map((release, i) => (
        <section key={release.tag} className="flex flex-col gap-1.5">
          { releases.length > 1 &&
            <h3 className="text-lg font-semibold tracking-tight text-foreground">
              {t("Version")} {release.version}
            </h3>
          }

          { release.notes.length > 0
            ? <Markdown>{release.notes}</Markdown>
            : <p className="text-muted italic">{t("No release notes were provided.")}</p>
          }

          { i < releases.length - 1 &&
            <hr className="mt-2 border-default" />
          }
        </section>
      )) }
    </div>
  );
}
