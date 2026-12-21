// The demo's colours are tokens with a dark value each. Run with: npm run test:theme
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (name) => readFileSync(new URL("../" + name, import.meta.url), "utf8");
const style = read("demo.css").replace(/url\("data:[^"]*"\)/g, "url()"), page = read("demo.tsx");
const hex = /#[0-9a-fA-F]{3,8}\b/g;
const tokenBlock = /:root(?::not\(\[data-theme=light\]\)|\[data-theme=dark\])?\{[^}]*\}/g;

const blocks = style.match(tokenBlock);
assert.equal(blocks.length, 3, "one light and two dark token blocks");
assert.equal(style.replace(tokenBlock, "").match(hex), null, "literal colour outside the token blocks");
const [light, systemDark, chosenDark] = blocks.map((block) => block.slice(block.indexOf("{") + 1, -1));
assert.equal(systemDark, chosenDark, "the two dark blocks differ");
assert.match(style, /@media screen and \(prefers-color-scheme:dark\)\{:root:not\(\[data-theme=light\]\)/);
assert.match(style, /@media screen\{:root\[data-theme=dark\]/, "print keeps the light tokens");

const names = (text) => [...text.matchAll(/(--[\w-]+):/g)].map((match) => match[1]);
assert.deepEqual(names(light), names(systemDark), "every token needs a dark value, in the same order");
const defined = new Set(names(light));
for (const use of style.replace(tokenBlock, "").match(/var\((--tool-[\w-]+)/g)) {
  assert.ok(defined.has(use.slice(4)), `${use}) is used but never defined`);
}

// Note identifiers must not depend on a secure context.
assert.equal(page.match(/crypto\.randomUUID\(\)/g).length, 1, "randomUUID is called only inside newId");
assert.match(page, /typeof crypto\.randomUUID === "function"/);
assert.equal(page.match(hex), null, "literal colour in the page");
console.log("PASS: demo colours are tokens with matching dark values");
