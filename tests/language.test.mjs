import assert from "node:assert/strict";
import test from "node:test";
import { resolveLanguage } from "../src/language.ts";

test("system language is used until a supported preference is saved", () => {
  assert.equal(resolveLanguage(["ru-RU", "en-US"]), "ru");
  assert.equal(resolveLanguage(["en-US", "ru-RU"]), "en");
  assert.equal(resolveLanguage(["de-DE"]), "en");
  assert.equal(resolveLanguage(["ru-RU"], "en"), "en");
  assert.equal(resolveLanguage(["en-US"], "ru"), "ru");
  assert.equal(resolveLanguage(["ru-RU"], "invalid"), "ru");
});
