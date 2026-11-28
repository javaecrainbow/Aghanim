import { assert, it } from "@effect/vitest";

import { acceptSidebarCategoryReply } from "./SidebarCategorySuggestions.ts";

const input = {
  titles: ["Fix login bug", "Trip to Kyoto", "Kyoto hotel list", "Weekly report", "Pasta recipe"],
  categories: ["Development", "Work admin"],
  allowNewCategories: true,
};

it("files titles into existing and new categories and indexes new ones after the input", () => {
  const accepted = acceptSidebarCategoryReply(input, {
    suggestions: [
      { titleIndex: 0, categoryIndex: 0, reason: "code" },
      { titleIndex: 1, newCategoryIndex: 1, reason: "travel" },
      { titleIndex: 2, newCategoryIndex: 1, reason: "travel" },
      { titleIndex: 3, newCategoryIndex: 2, reason: "same as an existing one" },
      // A second row for a title, an unknown title, and targets that do not exist are dropped.
      { titleIndex: 0, categoryIndex: 1, reason: "duplicate" },
      { titleIndex: 9, categoryIndex: 0, reason: "no such title" },
      { titleIndex: 4, categoryIndex: 7, reason: "no such category" },
    ],
    newCategories: [
      { label: "Unused", keywords: ["x"] },
      { label: " Travel ", keywords: ["kyoto", " trip", "kyoto", ""] },
      { label: "work ADMIN", keywords: ["report"] },
    ],
  });
  assert.deepStrictEqual(accepted, {
    suggestions: [
      { titleIndex: 0, categoryIndex: 0, reason: "code" },
      { titleIndex: 1, categoryIndex: 2, reason: "travel" },
      { titleIndex: 2, categoryIndex: 2, reason: "travel" },
      { titleIndex: 3, categoryIndex: 1, reason: "same as an existing one" },
    ],
    newCategories: [{ label: "Travel", keywords: ["kyoto", "trip"] }],
  });
});

it("ignores new categories unless the request allows them", () => {
  const accepted = acceptSidebarCategoryReply(
    { ...input, allowNewCategories: false },
    {
      suggestions: [
        { titleIndex: 0, categoryIndex: 0 },
        { titleIndex: 1, newCategoryIndex: 0, reason: "travel" },
      ],
      newCategories: [{ label: "Travel", keywords: ["kyoto"] }],
    },
  );
  assert.deepStrictEqual(accepted, {
    suggestions: [{ titleIndex: 0, categoryIndex: 0, reason: "" }],
    newCategories: [],
  });
});
