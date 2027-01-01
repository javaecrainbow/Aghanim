import { useAtomValue } from "@effect/atom-react";
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import * as Schema from "effect/Schema";
import { useUiText } from "~/i18n/useUiText";
import { useLocalStorage } from "~/hooks/useLocalStorage";
import { useSidebarSuggestionModels } from "~/hooks/useSidebarSuggestionModels";
import { readUiLocale } from "~/i18n";
import { randomUUID } from "~/lib/utils";
import { serverEnvironment } from "~/state/server";
import { useAtomCommand } from "~/state/use-atom-command";
import { setThreadCategories, type ThreadCategory } from "~/threadCategories";
import type { ModelSelection } from "@t3tools/contracts/modelSelection";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import { Dialog, DialogDescription, DialogPopup, DialogTitle } from "../ui/dialog";

type Candidate = { readonly key: string; readonly title: string };
type Row = Candidate & {
  /** An existing category id, or the id of a proposed new category. */
  readonly categoryId: string;
  readonly reason: string;
  readonly checked: boolean;
};
type NewCategory = {
  readonly id: string;
  readonly label: string;
  readonly keywords: readonly string[];
};

// The server takes at most 30 titles a call; larger sets go in turns, each seeing earlier proposals.
const TITLES_PER_REQUEST = 30;
const NEW_CATEGORY_PREFIX = "new:";
const sameLabel = (left: string, right: string) =>
  left.normalize("NFKC").trim().toLowerCase() === right.normalize("NFKC").trim().toLowerCase();

// The Unsorted group's button starts a sort through the mounted suggestions component.
let sortingHandler: (() => void) | null = null;
let sortingAvailable = false;
const sortingListeners = new Set<() => void>();
const subscribeSorting = (listener: () => void) => {
  sortingListeners.add(listener);
  return () => sortingListeners.delete(listener);
};
function publishSortingAvailable(next: boolean) {
  if (sortingAvailable === next) return;
  sortingAvailable = next;
  sortingListeners.forEach((listener) => listener());
}
export function requestCategorySorting() {
  sortingHandler?.();
}
export function useCategorySortingAvailable(): boolean {
  return useSyncExternalStore(
    subscribeSorting,
    () => sortingAvailable,
    () => false,
  );
}

export function ThreadCategorySuggestions({
  candidates,
  categories,
  modelSelection,
  onAddCategories,
}: {
  readonly candidates: readonly Candidate[];
  readonly categories: readonly ThreadCategory[];
  readonly modelSelection: ModelSelection | null;
  /** Saves categories the reviewed suggestions create, before threads move into them. */
  readonly onAddCategories: (added: readonly ThreadCategory[]) => void;
}) {
  const text = useUiText();
  const [seen, setSeen] = useLocalStorage(
    "t3code:sidebar-category-suggestions-seen:v1",
    false,
    Schema.Boolean,
  );
  const run = useAtomCommand(serverEnvironment.suggestSidebarCategories, { reportFailure: false });
  const { environmentId, models } = useSidebarSuggestionModels();
  const canSuggest = useAtomValue(
    serverEnvironment.suggestSidebarCategories.permissionAtom(environmentId),
  );
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<readonly Row[]>([]);
  const [newCategories, setNewCategories] = useState<readonly NewCategory[]>([]);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [model, setModel] = useState("");
  const [failure, setFailure] = useState<string | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [takingLonger, setTakingLonger] = useState(false);
  const generation = useRef(0);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- One delayed explanation for an in-flight model call.
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setTimeout(() => setTakingLonger(true), 10_000);
    return () => window.clearTimeout(timer);
  }, [waiting]);
  const targetExists = (categoryId: string) =>
    categoryId.startsWith(NEW_CATEGORY_PREFIX)
      ? newCategories.some((category) => category.id === categoryId)
      : categories.some((category) => category.id === categoryId);
  const selected = rows.filter((row) => row.checked && targetExists(row.categoryId));
  const proposedNew = newCategories.filter((category) =>
    rows.some((row) => row.categoryId === category.id),
  );
  const close = () => {
    ++generation.current;
    setOpen(false);
    setWaiting(false);
    setTakingLonger(false);
  };
  const request = async () => {
    if (!environmentId || !canSuggest || candidates.length === 0 || categories.length === 0) return;
    const version = ++generation.current;
    setOpen(true);
    setWaiting(true);
    setTakingLonger(false);
    setFailure(null);
    setRows([]);
    setNewCategories([]);
    setModel("");
    setProgress({ done: 0, total: candidates.length });
    const added: NewCategory[] = [];
    const collected: Row[] = [];
    for (let start = 0; start < candidates.length; start += TITLES_PER_REQUEST) {
      const batch = candidates.slice(start, start + TITLES_PER_REQUEST);
      const offered = [...categories, ...added].slice(0, 40);
      const result = await run({
        environmentId,
        input: {
          titles: batch.map((item) => item.title.slice(0, 500)),
          categories: offered.map((item) => item.label.slice(0, 120)),
          modelSelection,
          language: readUiLocale() === "zh-CN" ? "zh" : "en",
          allowNewCategories: true,
        },
      });
      if (version !== generation.current) return;
      if (result._tag !== "Success") {
        setFailure(
          "Could not get suggestions. Check the suggestion model in Settings and try again.",
        );
        break;
      }
      const fresh = (result.value.newCategories ?? []).map((proposal) => {
        const repeated = added.find((category) => sameLabel(category.label, proposal.label));
        if (repeated) return repeated;
        const entry = {
          id: `${NEW_CATEGORY_PREFIX}${added.length}`,
          label: proposal.label,
          keywords: proposal.keywords,
        };
        added.push(entry);
        return entry;
      });
      const targets = [...offered, ...fresh];
      for (const row of result.value.suggestions) {
        const item = batch[row.titleIndex];
        const target = targets[row.categoryIndex];
        if (item && target) {
          collected.push({ ...item, categoryId: target.id, reason: row.reason, checked: true });
        }
      }
      setModel(result.value.model);
      setRows([...collected]);
      setNewCategories([...added]);
      setProgress({
        done: Math.min(start + TITLES_PER_REQUEST, candidates.length),
        total: candidates.length,
      });
    }
    setWaiting(false);
    if (collected.length > 0) setSeen(true);
  };
  const requestFromGroup = useEffectEvent(() => void request());
  const canSort =
    environmentId !== null &&
    canSuggest &&
    models.length > 0 &&
    categories.length > 0 &&
    candidates.length > 0;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- tells the Unsorted group button, rendered elsewhere in the sidebar, whether a sort can start and how to start it
  useEffect(() => {
    publishSortingAvailable(canSort);
    sortingHandler = canSort ? () => requestFromGroup() : null;
    return () => {
      publishSortingAvailable(false);
      sortingHandler = null;
    };
  }, [canSort]);
  const confirm = () => {
    const usedNew = new Set(selected.map((row) => row.categoryId));
    const realIds = new Map<string, string>();
    const created = newCategories
      .filter((category) => usedNew.has(category.id))
      .map((category) => {
        const id = randomUUID();
        realIds.set(category.id, id);
        return { id, label: category.label, keywords: [...category.keywords] };
      });
    if (created.length > 0) onAddCategories(created);
    if (
      setThreadCategories(
        Object.fromEntries(
          selected.map((row) => [row.key, realIds.get(row.categoryId) ?? row.categoryId]),
        ),
      )
    )
      close();
    else setFailure("Could not save the category. Check available local storage.");
  };
  if (
    !open &&
    (seen || candidates.length < 5 || models.length === 0 || !canSuggest || categories.length === 0)
  )
    return null;
  const update = (key: string, patch: Partial<Row>) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  return (
    <>
      {!seen && candidates.length >= 5 ? (
        <aside className="space-y-2 rounded-xl border border-primary/30 bg-primary/5 p-3 text-xs">
          <p className="font-semibold">
            {text("{count} threads are still unsorted", { count: candidates.length })}
          </p>
          <p className="text-muted-foreground">
            {text("Get suggestions from titles and review them before moving threads.")}
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" size="xs" onClick={() => setSeen(true)}>
              {text("Later")}
            </Button>
            <Button size="xs" onClick={() => void request()}>
              {text("Help me categorize")}
            </Button>
          </div>
        </aside>
      ) : null}
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next) close();
        }}
      >
        <DialogPopup className="w-[min(calc(100vw-32px),560px)] max-w-none overflow-x-hidden">
          <div className="min-w-0 space-y-4 p-6">
            <DialogTitle>{text("Suggested categories")}</DialogTitle>
            <DialogDescription>
              {text("Only thread titles are shared. Checked threads move when you confirm.")}
            </DialogDescription>
            {waiting ? (
              <p role="status" className="text-sm text-muted-foreground">
                {progress.total > TITLES_PER_REQUEST
                  ? text("Classifying titles {done} of {total}…", progress)
                  : text(
                      takingLonger
                        ? "Still waiting for the model to classify these titles…"
                        : "Preparing title suggestions…",
                    )}
              </p>
            ) : null}
            {failure ? (
              <p role="alert" className="text-sm text-destructive">
                {text(failure)}
              </p>
            ) : null}
            {!waiting && !failure && rows.length === 0 ? (
              <p role="status" className="text-sm">
                {text("No matching categories were suggested.")}
              </p>
            ) : null}
            {proposedNew.length ? (
              <div className="space-y-1 rounded-xl border p-3 text-xs">
                <p className="font-semibold">{text("New categories")}</p>
                {proposedNew.map((category) => (
                  <div key={category.id} className="break-words">
                    <p>{category.label}</p>
                    {category.keywords.length ? (
                      <p className="text-muted-foreground">
                        {text("Keywords: {keywords}", { keywords: category.keywords.join(", ") })}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}
            {rows.length ? (
              <div className="max-h-[50vh] divide-y overflow-y-auto rounded-xl border">
                {rows.map((row) => (
                  <div
                    key={row.key}
                    className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 p-3 sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,144px)]"
                  >
                    <Checkbox
                      checked={row.checked}
                      aria-label={text("Include {title}", { title: row.title })}
                      onCheckedChange={(checked) => update(row.key, { checked })}
                    />
                    <div className="min-w-0 text-stardust-body">
                      <p className="break-words">{row.title}</p>
                      <p className="break-words text-xs text-muted-foreground">{row.reason}</p>
                    </div>
                    <select
                      aria-label={text("Category for {title}", { title: row.title })}
                      className="col-start-2 min-w-0 rounded-md border bg-background p-1 text-xs outline-primary sm:col-start-auto"
                      value={row.categoryId}
                      onChange={(event) => update(row.key, { categoryId: event.target.value })}
                    >
                      {categories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.label}
                        </option>
                      ))}
                      {proposedNew.map((category) => (
                        <option key={category.id} value={category.id}>
                          {text("New category: {name}", { name: category.label })}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            ) : null}
            <div className="flex flex-wrap items-center justify-end gap-2">
              {model && !waiting ? (
                <span className="mr-auto text-xs text-muted-foreground">{model}</span>
              ) : null}
              <Button variant="outline" onClick={close}>
                {text("Cancel")}
              </Button>
              {failure && rows.length === 0 ? (
                <Button onClick={() => void request()}>{text("Retry")}</Button>
              ) : (
                <Button disabled={waiting || selected.length === 0} onClick={confirm}>
                  {text("Move {count} threads", { count: selected.length })}
                </Button>
              )}
            </div>
          </div>
        </DialogPopup>
      </Dialog>
    </>
  );
}
