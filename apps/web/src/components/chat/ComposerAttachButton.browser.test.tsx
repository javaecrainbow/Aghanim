import { GTProvider } from "gt-react";
import { useRef } from "react";
import { describe, expect, it, vi } from "vite-plus/test";
import zh from "../../i18n/translations/zh.json";
import { render } from "../../../test/render";
import { TooltipProvider } from "../ui/tooltip";
import { ComposerAttachButton, ComposerAttachInput } from "./ComposerAttachButton";

function AttachHarness(props: {
  readonly onPickFiles: (files: File[]) => void;
  readonly onPickFolder?: () => void;
  readonly disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <ComposerAttachInput ref={inputRef} onPickFiles={props.onPickFiles} />
      <ComposerAttachButton
        onOpenPicker={() => inputRef.current?.click()}
        onPickFolder={props.onPickFolder}
        {...(props.disabled ? { disabled: true } : {})}
      />
    </>
  );
}

describe("ComposerAttachButton", () => {
  it("renders V9 30x30 circular '+' button with aria-label and no native title", async () => {
    const onPickFiles = vi.fn();

    await using screen = await render(
      <GTProvider locale="zh" translations={{ zh, en: {} } as never}>
        <TooltipProvider>
          <AttachHarness onPickFiles={onPickFiles} />
        </TooltipProvider>
      </GTProvider>,
    );

    const button = screen.getByRole("button", { name: "添加附件" }).element() as HTMLButtonElement;
    expect(button.hasAttribute("title")).toBe(false);
    expect(button.getAttribute("data-v9-sf-btn")).toBe("attach");
    const rect = button.getBoundingClientRect();
    expect(Math.round(rect.width)).toBe(30);
    expect(Math.round(rect.height)).toBe(30);

    const svg = button.querySelector("svg");
    expect(svg).not.toBeNull();
    expect(svg!.getAttribute("stroke-width")).toBe("1.8");
    expect(svg!.getAttribute("stroke-linecap")).toBe("round");
  });

  it("opens the hidden file input on click and forwards both image and ordinary files into the attachment pipeline", async () => {
    const onPickFiles = vi.fn();

    await using screen = await render(
      <GTProvider locale="zh" translations={{ zh, en: {} } as never}>
        <TooltipProvider>
          <AttachHarness onPickFiles={onPickFiles} />
        </TooltipProvider>
      </GTProvider>,
    );

    const input = screen.container.querySelector<HTMLInputElement>(
      'input[data-composer-attach-input="true"]',
    );
    expect(input).not.toBeNull();
    expect(input!.type).toBe("file");
    expect(input!.multiple).toBe(true);
    expect(input!.accept).toBe("");

    const clickSpy = vi.spyOn(input!, "click").mockImplementation(() => {});
    await screen.getByRole("button", { name: "添加附件" }).click();
    expect(clickSpy).toHaveBeenCalledOnce();

    const image = new File(["png-bytes"], "screenshot.png", { type: "image/png" });
    const text = new File(["hello"], "notes.md", { type: "text/markdown" });
    const transfer = new DataTransfer();
    transfer.items.add(image);
    transfer.items.add(text);
    input!.files = transfer.files;
    input!.dispatchEvent(new Event("change", { bubbles: true }));

    expect(onPickFiles).toHaveBeenCalledOnce();
    const forwarded = onPickFiles.mock.calls[0]![0] as File[];
    expect(forwarded.map((file) => file.name)).toEqual(["screenshot.png", "notes.md"]);
  });

  it("ignores an empty selection and respects disabled state", async () => {
    const onPickFiles = vi.fn();

    await using screen = await render(
      <GTProvider locale="zh" translations={{ zh, en: {} } as never}>
        <TooltipProvider>
          <AttachHarness onPickFiles={onPickFiles} />
        </TooltipProvider>
      </GTProvider>,
    );

    const input = screen.container.querySelector<HTMLInputElement>(
      'input[data-composer-attach-input="true"]',
    )!;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    expect(onPickFiles).not.toHaveBeenCalled();

    await screen.rerender(
      <GTProvider locale="zh" translations={{ zh, en: {} } as never}>
        <TooltipProvider>
          <AttachHarness onPickFiles={onPickFiles} disabled />
        </TooltipProvider>
      </GTProvider>,
    );
    const button = screen.getByRole("button", { name: "添加附件" }).element() as HTMLButtonElement;
    expect(button.disabled).toBe(true);
  });

  it("offers Files and Folder choices when a folder can be attached", async () => {
    const onPickFiles = vi.fn();
    const onPickFolder = vi.fn();

    await using screen = await render(
      <GTProvider locale="zh" translations={{ zh, en: {} } as never}>
        <TooltipProvider>
          <AttachHarness onPickFiles={onPickFiles} onPickFolder={onPickFolder} />
        </TooltipProvider>
      </GTProvider>,
    );

    const button = screen.getByRole("button", { name: "添加文件或文件夹" });
    expect((button.element() as HTMLElement).getAttribute("data-v9-sf-btn")).toBe("attach");
    const input = screen.container.querySelector<HTMLInputElement>(
      'input[data-composer-attach-input="true"]',
    )!;
    const clickSpy = vi.spyOn(input, "click").mockImplementation(() => {});

    await button.click();
    await screen.getByRole("menuitem", { name: "文件夹…" }).click();
    expect(onPickFolder).toHaveBeenCalledOnce();
    expect(clickSpy).not.toHaveBeenCalled();

    await button.click();
    await screen.getByRole("menuitem", { name: "文件…" }).click();
    expect(clickSpy).toHaveBeenCalledOnce();
  });
});
