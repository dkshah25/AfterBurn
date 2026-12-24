import type { Page } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import type { Journey } from "./model.js";
import { setTimeout as wait } from "node:timers/promises";
type Step = Journey["steps"][number];
export async function check(
  page: Page,
  s: Step,
  timeout: number,
  issues: string[],
) {
  const byLabel = (label: string) => page.getByLabel(label, { exact: true });
  const control = () => {
    if (!("role" in s)) throw Error("Missing role");
    return page.getByRole(s.role, { name: s.name, exact: true });
  };
  async function expect(read: () => Promise<unknown>, expected: unknown) {
    const end = Date.now() + timeout;
    let actual;
    do {
      actual = await read();
      if (actual === expected) return JSON.stringify(actual);
      await wait(50);
    } while (Date.now() < end);
    throw Error(
      "Expected " +
        JSON.stringify(expected) +
        "; observed " +
        JSON.stringify(actual).slice(0, 400),
    );
  }
  switch (s.action) {
    case "select":
      await byLabel(s.label).selectOption({ label: s.option });
      break;
    case "check":
    case "uncheck":
      await byLabel(s.label).setChecked(s.action === "check");
      break;
    case "key":
      await page.keyboard.press(s.key);
      break;
    case "hidden":
      await page
        .getByText(s.text, { exact: true })
        .waitFor({ state: "hidden" });
      break;
    case "value":
      return expect(() => byLabel(s.label).inputValue(), s.value);
    case "text":
      return expect(() => control().innerText(), s.text);
    case "count":
      return expect(() => control().count(), s.count);
    case "disabled":
      return expect(() => control().isDisabled(), s.disabled);
    case "focused":
      return expect(
        () => control().evaluate((el) => el === document.activeElement),
        true,
      );
    case "viewport":
      await page.setViewportSize({ width: s.width, height: s.height });
      break;
    case "upload":
      await byLabel(s.label).setInputFiles({
        name: s.filename,
        mimeType: "text/plain",
        buffer: Buffer.from(s.content),
      });
      break;
    case "layout": {
      const result = await page.evaluate(() => {
        const overflow = document.documentElement.scrollWidth - innerWidth;
        const outside = Array.from(
          document.querySelectorAll("button,input,select,textarea,a[href]"),
        )
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return r.width > 0 && (r.left < 0 || r.right > innerWidth);
          })
          .map((el) => el.tagName)
          .slice(0, 10);
        return { overflow, outside };
      });
      if (result.overflow > 0 || result.outside.length)
        throw Error("Horizontal layout heuristic: " + JSON.stringify(result));
      return JSON.stringify(result);
    }
    case "clean": {
      const remaining = issues.filter((x) => !s.ignore?.includes(x));
      if (remaining.length)
        throw Error("Observed browser issues: " + remaining.join(" | "));
      return "No unmatched issues so far. Ignored " + issues.length;
    }
    case "accessibility": {
      let timer: NodeJS.Timeout | undefined;
      const scan = await Promise.race([
        new AxeBuilder({ page }).analyze(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(Error("axe scan timed out")), 15000);
        }),
      ]).finally(() => clearTimeout(timer));
      if (scan.violations.length)
        throw Error(
          "axe " +
            scan.testEngine.version +
            " found " +
            scan.violations.length +
            " violations: " +
            scan.violations
              .map(
                (v) =>
                  v.id +
                  " " +
                  v.impact +
                  " " +
                  v.help +
                  " " +
                  v.nodes
                    .slice(0, 2)
                    .map((n) => n.target.join(" "))
                    .join(", "),
              )
              .join(" | "),
        );
      return (
        "axe " +
        scan.testEngine.version +
        ": no violations; " +
        scan.incomplete.length +
        " incomplete rules need review (" +
        scan.incomplete
          .map((r) => r.id)
          .join(", ")
          .slice(0, 400) +
        "). Not a compliance determination."
      );
    }
    default:
      throw Error("Unsupported step " + s.action);
  }
}
