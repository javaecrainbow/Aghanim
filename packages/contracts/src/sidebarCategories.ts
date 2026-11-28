import * as Schema from "effect/Schema";
import { ModelSelection } from "./modelSelection.ts";

const Title = Schema.String.check(Schema.isMaxLength(500));
const Category = Schema.String.check(Schema.isMaxLength(120));
export const SidebarCategorySuggestionInput = Schema.Struct({
  titles: Schema.Array(Title).check(Schema.isMinLength(1), Schema.isMaxLength(30)),
  categories: Schema.Array(Category).check(Schema.isMinLength(1), Schema.isMaxLength(40)),
  modelSelection: Schema.NullOr(ModelSelection),
  language: Schema.Literals(["en", "zh"]),
  /** Lets the model propose new categories for titles no existing one fits. */
  allowNewCategories: Schema.optional(Schema.Boolean),
});
export type SidebarCategorySuggestionInput = typeof SidebarCategorySuggestionInput.Type;

/** `categoryIndex` points into the input categories followed by `newCategories`. */
export const SidebarCategorySuggestionRow = Schema.Struct({
  titleIndex: Schema.Int,
  categoryIndex: Schema.Int,
  reason: Schema.String.check(Schema.isMaxLength(240)),
});
export const SidebarNewCategorySuggestion = Schema.Struct({
  label: Schema.String.check(Schema.isMaxLength(60)),
  keywords: Schema.Array(Schema.String.check(Schema.isMaxLength(40))).check(Schema.isMaxLength(8)),
});
export type SidebarNewCategorySuggestion = typeof SidebarNewCategorySuggestion.Type;
export const SidebarCategorySuggestionOutput = Schema.Struct({
  model: Schema.String,
  suggestions: Schema.Array(SidebarCategorySuggestionRow),
  newCategories: Schema.optional(Schema.Array(SidebarNewCategorySuggestion)),
});
export class SidebarCategorySuggestionError extends Schema.TaggedError<SidebarCategorySuggestionError>()(
  "SidebarCategorySuggestionError",
  { reason: Schema.Literals(["noModel", "noPrice", "generationFailed"]) },
) {}
