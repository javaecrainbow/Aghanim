import { FileIcon, FolderIcon } from "lucide-react";
import type { Ref } from "react";

import { useUiText } from "~/i18n/useUiText";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "../ui/menu";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";
import { composerFloatingLayerProps } from "./composerEventScope";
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
  onPickFiles,
}: {
  readonly ref: Ref<HTMLInputElement>;
  readonly onPickFiles: (files: File[]) => void;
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
        onPickFiles(files);
      }}
    />
  );
}

/** V9 circular "+" attachment button; opens the form-level file picker, or a Files / Folder menu. */
export function ComposerAttachButton({
  onOpenPicker,
  onPickFolder,
  disabled = false,
}: {
  readonly onOpenPicker: () => void;
  readonly onPickFolder?: (() => void) | undefined;
  readonly disabled?: boolean;
}) {
  const uiText = useUiText();
  if (onPickFolder === undefined) {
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
              aria-label={uiText("Add attachment")}
            />
          }
        >
          <V9PlusIcon />
        </TooltipTrigger>
        <TooltipPopup side="top">{uiText("Upload file or image")}</TooltipPopup>
      </Tooltip>
    );
  }

  const label = uiText("Attach files or a folder");
  return (
    <Menu>
      <Tooltip>
        <TooltipTrigger
          render={
            <MenuTrigger
              disabled={disabled}
              render={
                <button
                  type="button"
                  data-v9-sf-btn="attach"
                  data-composer-attach-btn="true"
                  aria-label={label}
                />
              }
            />
          }
        >
          <V9PlusIcon />
        </TooltipTrigger>
        <TooltipPopup side="top">{label}</TooltipPopup>
      </Tooltip>
      <MenuPopup align="start" {...composerFloatingLayerProps}>
        <MenuItem onClick={onOpenPicker}>
          <FileIcon />
          {uiText("Files…")}
        </MenuItem>
        <MenuItem onClick={onPickFolder}>
          <FolderIcon />
          {uiText("Folder…")}
        </MenuItem>
      </MenuPopup>
    </Menu>
  );
}
