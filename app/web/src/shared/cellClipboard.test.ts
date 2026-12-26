import { expect, it } from "vitest";
import { pastedCells, rememberCopy } from "./cellClipboard";

it("同じタブで直近の識別子と範囲全体が一致した場合だけ元の精度を使う", () => {
  const html = '<pre data-bluut-copy="a">¥101\n¥102</pre>';
  const text = "¥101\n¥102";
  const exact = "¥100.5\n¥102";
  rememberCopy("a", { text, exact });
  expect(pastedCells("¥101\r\n¥102", html)).toBe(exact);
  expect(pastedCells("¥101\n¥103", html)).toBe("¥101\n¥103");
  expect(pastedCells(text, "")).toBe(text);
  rememberCopy("b", { text, exact: "¥101.1\n¥102" });
  expect(pastedCells(text, html)).toBe(text);
});
