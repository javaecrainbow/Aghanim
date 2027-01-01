import { uiText } from "~/i18n";
import type { KeybindingCommand, ResolvedKeybindingsConfig } from "@t3tools/contracts/keybindings";
import type { UsageChartMetric } from "./UsageProviderChart";
import { resolveShortcutCommand, type ShortcutEventLike } from "../../keybindings";
import { OPEN_MODAL_DIALOG_SELECTOR } from "../../lib/openModal";

/** "disk" survives only so an old saved choice still reads; the tab itself moved to Settings → Storage & cleanup. */
export type UsageMetric = UsageChartMetric | "limits" | "disk";
export const METRIC_OPTIONS = [
  {
    value: "cost",
    get label() {
      return uiText("Cost");
    },
    command: "usage.cost",
  },
  {
    value: "tokens",
    get label() {
      return uiText("Tokens");
    },
    command: "usage.tokens",
  },
  {
    value: "limits",
    get label() {
      return uiText("Limits");
    },
    command: "usage.limits",
  },
] as const satisfies readonly { value: UsageMetric; label: string; command: KeybindingCommand }[];

export const WINDOW_OPTIONS = [
  {
    days: 1,
    get label() {
      return uiText("Past 24h");
    },
    command: "usage.period.day",
  },
  {
    days: 7,
    get label() {
      return uiText("7 days");
    },
    command: "usage.period.week",
  },
  {
    days: 30,
    get label() {
      return uiText("30 days");
    },
    command: "usage.period.month",
  },
  {
    days: 90,
    get label() {
      return uiText("90 days");
    },
    command: "usage.period.quarter",
  },
] as const;

// Popovers are left out: the page's open on hover and leave the page usable.
const OPEN_OVERLAY_SELECTOR = [
  OPEN_MODAL_DIALOG_SELECTOR,
  '[data-slot="menu-popup"]:is([data-open],[data-ending-style])',
  '[data-slot="select-popup"]:is([data-open],[data-ending-style])',
  '[data-context-menu="true"]',
].join(",");

/** Whether an overlay is open above the Usage modal. Focus can be on the body then. */
function isUsageCovered() {
  const usageModal = document.querySelector("[data-app-modal]");
  // Layers of the page behind the modal come before it in the document.
  return Array.from(document.querySelectorAll(OPEN_OVERLAY_SELECTOR)).some(
    (overlay) =>
      usageModal === null ||
      (usageModal.compareDocumentPosition(overlay) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
  );
}

export function resolveUsageShortcut(
  event: ShortcutEventLike & { target: EventTarget | null },
  keybindings: ResolvedKeybindingsConfig,
) {
  const target = event.target;
  if (
    target instanceof HTMLElement &&
    (target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.tagName === "SELECT" ||
      target.isContentEditable ||
      target.closest(
        '[role="dialog"]:not([data-app-modal]), [aria-modal="true"]:not([data-app-modal]), [data-slot$="popup"]:not([data-app-modal])',
      ))
  ) {
    return null;
  }

  const command = resolveShortcutCommand(event, keybindings, {
    context: { usagePageOpen: true },
  });
  return command !== null && isUsageCovered() ? null : command;
}
