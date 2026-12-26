import { expect, it } from "vitest";
import { meta, testTable } from "../../../tests/unit/engine/tableFixtures";
import { DEFAULT_FORMAT, type ColumnFormat, type ColumnType } from "../../shared/schema";
import { Workbook } from "../workbook";
import { convertColumn } from "./convert";
import { daysFromYmd, parseDatetime } from "./values";

const ctx = { currentYear: 2026 };

function book(type: ColumnType, values: (string | number)[], format: Partial<ColumnFormat> = {}) {
  const wb = new Workbook(() => ctx);
  wb.addTable(testTable("t1", "表", [[meta("c1", "値", type, { format: { ...DEFAULT_FORMAT, ...format } }), values]]));
  return wb;
}

it.each<[ColumnType, Partial<ColumnFormat>, number[], string[]]>([
  ["date", { datePattern: "yyyy" }, [daysFromYmd(2024, 12, 5)!], ["2024-12-05"]],
  ["datetime", {}, [parseDatetime("2026-12-05 09:30:15", ctx)!], ["2026-12-05 09:30:15"]],
  ["number", { decimals: 0 }, [1.234, 1.4], ["1.234", "1.4"]],
  ["number", { decimals: 0, percent: true }, [0.12345], ["12.345%"]],
  ["currency", {}, [100.5, -100.5], ["¥100.5", "-¥100.5"]],
])("%s をテキストや選択肢にするとき表示で省略された桁を保持する", (type, format, values, expected) => {
  const table = book(type, values, format).table("t1");
  const text = convertColumn(table, 0, "text", ctx);
  expect(values.map((_, i) => text.data.get(i))).toEqual(expected);
  const choices = convertColumn(table, 0, "choice", ctx);
  expect(choices.meta.options.map(o => o.label)).toEqual(expected);
  expect(choices.failures).toBe(0);
  expect(values.map((_, i) => choices.data.get(i))).toEqual(choices.meta.options.map(o => o.id));
});
