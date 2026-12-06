import type { Ref } from "react";

import { useUiText } from "~/i18n/useUiText";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";
import "./composerV9.css";

function V9PlusIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

// Kept outside the composer footer: on mobile the picker blurs the editor and the
// footer unmounts, and a detached input never delivers its change event.
export function ComposerAttachInput({
  ref,
  addComposerAttachments,
  focusComposer,
}: {
  readonly ref: Ref<HTMLInputElement>;
  readonly addComposerAttachments: (files: File[]) => Promise<boolean>;
  readonly focusComposer: () => void;
}) {
  return (
    <input
      ref={ref}
      type="file"
      multiple
      tabIndex={-1}
      aria-hidden="true"
      className="hidden"
      data-composer-attach-input="true"
      onChange={(event) => {
        const files = Array.from(event.currentTarget.files ?? []);
        event.currentTarget.value = "";
        if (files.length === 0) return;
        // Inserting a chip refocuses the editor after the draft renders;
        // focusing synchronously here would report the editor's stale text
        // over the prompt that was just written.
        void addComposerAttachments(files).then((inserted) => {
          if (!inserted) focusComposer();
        });
      }}
    />
  );
}

/** V9 circular "+" attachment button; opens the form-level file picker. */
export function ComposerAttachButton({
  onOpenPicker,
  disabled = false,
}: {
  readonly onOpenPicker: () => void;
  readonly disabled?: boolean;
}) {
  const uiText = useUiText();
  const ariaLabel = uiText("Add attachment");
  const tooltipLabel = uiText("Upload file or image");

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            data-v9-sf-btn="attach"
            data-composer-attach-btn="true"
            disabled={disabled}
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => {
              if (!disabled) onOpenPicker();
            }}
            aria-label={ariaLabel}
          />
        }
      >
        <V9PlusIcon />
      </TooltipTrigger>
      <TooltipPopup side="top">{tooltipLabel}</TooltipPopup>
    </Tooltip>
  );
}
