import { expect, test } from "bun:test";
import { pickJson } from "../src/pick-json";

test("picks top-level values, however the text is split", async () => {
  const value = {
    first: { wanted: 1, note: 'a "wanted": } , [' },
    text: '\\"wanted\\": {',
    wanted: { list: [1, { deep: "}" }], ok: true },
    "sp ace": "x\\",
    last: -1.5,
  };
  const expected = { wanted: value.wanted, "sp ace": value["sp ace"], last: value.last };
  for (const text of [JSON.stringify(value), JSON.stringify(value, null, 4)]) {
    for (const size of [1, 7, text.length]) {
      const chunks = text.match(new RegExp(`[^]{1,${size}}`, "g"))!;
      expect(await pickJson(chunks, ["wanted", "sp ace", "last", "missing"])).toEqual(expected);
    }
  }
  expect(await pickJson(["{}"], ["wanted"])).toEqual({});
});

test("rejects text that isn't a complete object", async () => {
  for (const text of ["", "<html>", '{"a": 1', '{"a": "x', "[1]"]) {
    expect(await pickJson([text], ["a"]).catch((error) => error)).toBeInstanceOf(SyntaxError);
  }
});
