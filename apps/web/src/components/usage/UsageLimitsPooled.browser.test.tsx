import { RegistryContext } from "@effect/atom-react";
import { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import { ProviderDriverKind, ProviderInstanceId } from "@t3tools/contracts/providerInstance";
import type { ServerProvider } from "@t3tools/contracts/server";
import { CHATGPT_USAGE_URL } from "@t3tools/shared/usageLimits";
import { describe, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import "~/index.css";

import {
  deriveProviderInstanceEntries,
  resolveProviderInstanceInitials,
} from "~/providerInstances";
import { appAtomRegistry } from "../../rpc/atomRegistry";
import { render } from "../../../test/render";
import { testUiLocale } from "../../../test/uiLocale";
import { UsageLimitsPooled } from "./UsageLimitsPooled";

const checkedAt = "2026-10-25T16:00:00.000Z";
const now = Date.parse("2026-01-01T00:00:00.000Z");

function managedChatGpt(instanceId: string, displayName: string): ServerProvider {
  return {
    instanceId: ProviderInstanceId.make(instanceId),
    driver: ProviderDriverKind.make("codex"),
    displayName,
    enabled: true,
    installed: true,
    version: "0.164.0",
    status: "ready",
    auth: { status: "authenticated" },
    checkedAt,
    models: [],
    slashCommands: [],
    skills: [],
    usageLimits: {
      checkedAt,
      windows: [],
      unavailable: { reason: "unsupported", message: "Track usage in ChatGPT." },
      externalUsage: { label: "ChatGPT usage", url: CHATGPT_USAGE_URL },
    },
  };
}

function claudeAccount(instanceId: string, usedPercent: number, resetsAt: string): ServerProvider {
  return {
    instanceId: ProviderInstanceId.make(instanceId),
    driver: ProviderDriverKind.make("claudeAgent"),
    displayName: "Claude",
    enabled: true,
    installed: true,
    version: null,
    status: "ready",
    auth: { status: "authenticated", email: `${instanceId}@example.com` },
    checkedAt: "2026-01-01T00:00:00.000Z",
    models: [],
    slashCommands: [],
    skills: [],
    usageLimits: {
      checkedAt: "2026-01-01T00:00:00.000Z",
      windows: [
        {
          id: "seven_day",
          kind: "weekly",
          label: "Weekly",
          usedPercent,
          resetsAt,
          windowDurationMins: 7 * 24 * 60,
        },
      ],
    },
  };
}

describe("UsageLimitsPooled ChatGPT usage card", () => {
  it("names the managed connections it covers", async () => {
    const presentations = new Map([
      [
        EnvironmentId.make("desk"),
        {
          entry: { target: { label: "Desk" } },
          serverConfig: {
            providers: [
              managedChatGpt("chatgpt_work", "ChatGPT Work"),
              managedChatGpt("chatgpt_personal", "ChatGPT Personal"),
            ],
          },
        },
      ],
    ]);
    await using screen = await render(
      <UsageLimitsPooled presentations={presentations} now={Date.parse(checkedAt)} />,
    );

    await expect
      .element(screen.getByText("ChatGPT Work on Desk, ChatGPT Personal on Desk"))
      .toBeVisible();
    await expect
      .element(screen.getByText("View usage in ChatGPT with your connected account."))
      .toBeVisible();
  });
});

it("suppresses stale and failed quota predictions while keeping last readings visible", async () => {
  using _locale = testUiLocale("zh-CN");
  const provider = managedChatGpt("sample", "Sample quota");
  const limit = {
    checkedAt,
    windows: [
      {
        id: "weekly",
        kind: "weekly" as const,
        label: "Weekly",
        usedPercent: 90,
        windowDurationMins: 10080,
        resetsAt: "2026-10-26T16:00:00.000Z",
      },
    ],
  };
  for (const unavailable of [undefined, { reason: "probeFailed" as const }]) {
    const presentations = new Map([
      [
        EnvironmentId.make("desk"),
        {
          entry: { target: { label: "Desk" } },
          serverConfig: {
            providers: [
              { ...provider, usageLimits: { ...limit, ...(unavailable ? { unavailable } : {}) } },
            ],
          },
        },
      ],
    ]);
    await using screen = await render(
      <UsageLimitsPooled presentations={presentations} now={Date.parse(checkedAt) + 600001} />,
    );
    const text = screen.container.textContent;
    expect(text).toContain("暂不预测");
    expect(text).not.toContain("部分额度按当前速度会提前用完");
    expect(text).not.toContain("充足");
  }
});

it("gives each Claude login its own card, titled by its instance name", async () => {
  const claude = (instanceId: string, displayName: string, email: string, used: number) => ({
    ...managedChatGpt(instanceId, displayName),
    driver: ProviderDriverKind.make("claudeAgent"),
    auth: { status: "authenticated" as const, email },
    usageLimits: {
      checkedAt,
      windows: [
        {
          id: "seven_day",
          kind: "weekly" as const,
          label: "Weekly",
          usedPercent: used,
          windowDurationMins: 10080,
          resetsAt: "2026-10-27T16:00:00.000Z",
        },
      ],
    },
  });
  const presentations = new Map([
    [
      EnvironmentId.make("desk"),
      {
        entry: { target: { label: "Desk" } },
        serverConfig: {
          providers: [
            claude("claude-pro2", "Claude 小号 Pro", "a@example.invalid", 10),
            claude("claude-pro3", "Claude 小号 3", "b@example.invalid", 60),
          ],
        },
      },
    ],
  ]);
  await using screen = await render(
    <UsageLimitsPooled presentations={presentations} now={Date.parse(checkedAt)} />,
  );
  const cards = [...screen.container.querySelectorAll<HTMLElement>("[data-usage-card]")];
  const titles = cards.map((card) => card.querySelector("h2")?.textContent ?? "");
  expect(titles.filter((title) => title.startsWith("Claude 小号 Pro"))).toHaveLength(1);
  expect(titles.filter((title) => title.startsWith("Claude 小号 3"))).toHaveLength(1);
  expect(cards.filter((card) => card.id.startsWith("usage-limit-claudeAgent:"))).toHaveLength(2);
  const timeline = cards.map((card) => card.textContent ?? "").join("");
  expect(timeline).toContain("Claude 小号 3Lowest remaining 40%");
  expect(timeline).toContain("Claude 小号 ProLowest remaining 90%");
});

it.each([
  ["default account resets first", "2026-01-03T00:00:00.000Z", "2026-01-07T00:00:00.000Z"],
  ["second account resets first", "2026-01-07T00:00:00.000Z", "2026-01-03T00:00:00.000Z"],
])("popover badges match the model picker when the %s", async (_, defaultReset, secondReset) => {
  const providers = [
    claudeAccount("claudeAgent", 88, defaultReset),
    claudeAccount("claudeAgent_2", 0, secondReset),
  ];
  const entries = deriveProviderInstanceEntries(providers);
  const [defaultBadge, secondBadge] = entries.map((entry) =>
    resolveProviderInstanceInitials(entry, entries),
  );
  expect(defaultBadge).not.toBe(secondBadge);

  await using screen = await render(
    <RegistryContext.Provider value={appAtomRegistry}>
      <UsageLimitsPooled
        now={now}
        presentations={
          new Map([
            [
              EnvironmentId.make("primary"),
              { entry: { target: { label: "Local" } }, serverConfig: { providers } },
            ],
          ])
        }
      />
    </RegistryContext.Provider>,
  );

  const popoverBadge = async (segment: RegExp, left: string) => {
    await screen.getByRole("button", { name: segment }).first().hover();
    // The outgoing segment's panel stays mounted while the shared popover moves.
    const panel = () => page.getByRole("dialog").query()?.querySelector("[data-current]");
    await expect.poll(() => panel()?.textContent).toContain(left);
    return panel()?.querySelector("[aria-hidden]:not(svg)")?.textContent;
  };
  expect({
    default: await popoverBadge(/12% left/, "12%"),
    second: await popoverBadge(/100% left/, "100%"),
  }).toEqual({ default: defaultBadge, second: secondBadge });
});
