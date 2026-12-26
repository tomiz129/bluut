import { expect, test } from "../fixtures";
import { cellText, clickCell, csv, importCsv, openApp } from "../helpers";

for (const key of ["c", "x"]) {
  test(`円の端数を保って貼り付け、外部への文字は表示どおり（${key}）`, async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await openApp(page);
    await importCsv(page, csv("金額.csv", "金額\n¥100.5\n¥2\n¥3\n"));
    await clickCell(page, 0, 0);
    await page.keyboard.press("ControlOrMeta+" + key);
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe("¥101");
    if (key === "x") await expect.poll(() => cellText(page, 0, 0)).toBe("");
    for (const row of [1, 2]) {
      if (row === 2) await page.evaluate(() => navigator.clipboard.writeText("¥101"));
      await clickCell(page, row, 0);
      await page.keyboard.press("ControlOrMeta+v");
      await expect.poll(() => cellText(page, row, 0)).toBe("¥101");
      await clickCell(page, row, 0);
      await page.keyboard.press("F2");
      await expect(page.getByTestId("cell-editor")).toHaveValue(row === 1 ? "100.5" : "101");
      await page.keyboard.press("Escape");
    }
  });
}

test("テキストだけを書ける環境で端数のある金額を切り取っても元のセルは消さない", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openApp(page);
  await importCsv(page, csv("端数.csv", "額\n100.5円\n"));
  await page.evaluate(() => Object.defineProperty(window, "ClipboardItem", { value: undefined }));
  await clickCell(page, 0, 0);
  await page.keyboard.press("ControlOrMeta+x");
  await expect(page.getByTestId("notice")).toContainText("コピーしました");
  await expect.poll(() => cellText(page, 0, 0)).toBe("¥101");
});
