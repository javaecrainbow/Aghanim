import { isChineseLocale } from "./customLocale";
import { chineseDuration } from "./conversationLabel";
import { useLocale } from "gt-react";
import { uiText } from "./index";

const DURATION_SOURCE = /^(Worked for|Continued for|You stopped after) /;

/**
 * Custom terms follow GT's reactive locale but read the fork's zhCN catalog directly:
 * GT v12's `gt` only takes compiled tagged templates, so runtime source strings can't go through it.
 */
export function useUiText() {
  const chinese = isChineseLocale(useLocale());
  return (source: string, values?: Readonly<Record<string, unknown>>) => {
    if (!chinese) return uiText(source, values, "en");
    const localized =
      values && Object.hasOwn(values, "duration") && DURATION_SOURCE.test(source)
        ? { ...values, duration: chineseDuration(String(values.duration)) }
        : values;
    return uiText(source, localized, "zh-CN");
  };
}
