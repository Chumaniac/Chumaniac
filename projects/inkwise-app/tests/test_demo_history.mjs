import assert from "node:assert/strict";
import { createReview, parseHistory, readReviewFile } from "../demo/dist/history.js";
import { samples } from "../demo/dist/data.js";
const sample = Object.values(samples)[0];
const record = {
  id: "test",
  savedAt: new Date().toISOString(),
  report: {
    ...sample,
    mode: "synthetic-example",
    comment: "合成复核",
    approved: false,
  },
};
assert.equal(parseHistory(null).length, 0);
assert.throws(() => parseHistory(""), /原记录已保留/);
assert.equal(
  parseHistory(JSON.stringify({ version: 1, items: [record] })).length,
  1,
);
assert.throws(() =>
  parseHistory(
    JSON.stringify({
      version: 1,
      items: [
        { ...record, report: { ...record.report, text: "真实学生内容" } },
      ],
    }),
  ),
);
assert.throws(() =>
  parseHistory(
    JSON.stringify({
      version: 1,
      items: [
        { ...record, report: { ...record.report, scores: [999, 0, 0, 0, 0] } },
      ],
    }),
  ),
);
assert.throws(() =>
  parseHistory(JSON.stringify({ version: 1, items: Array(11).fill(record) })),
);
console.log("PASS: synthetic-only history, score boundaries and capacity");

// A legacy browser export with English weights and a separate language rule.
const draft = {
  knowledgeRelease: "demo-v0.1",
  mode: "manual-review",
  policy: "zh",
  title: "续评练习",
  text: "第一段\n\n第二段",
  rubric: "自定义内容 · 教师量规待确认",
  weights: [25, 20, 15, 20, 20],
  comment: "补上结尾的细节。",
  scores: null,
  draftScores: [0, 20, null, null, 18],
};
const read = value => readReviewFile(new Blob([JSON.stringify(value)]));
const margin = { at: 5, quote: "第二段", body: "再补一处细节。" };
const annotated = await read({ ...draft, margins: [margin] });
assert.deepEqual(annotated.review.margins, [margin]);
for (const margins of [
  [{ ...margin, at: 1 }], [margin, margin], [{ ...margin, body: "甲".repeat(501) }],
  [{ ...margin, quote: "" }], Array(25).fill(margin),
]) await assert.rejects(read({ ...draft, margins }), /旁批/);
const resumed = await read({
  ...draft, approved: true, approvedAt: "forged", allowReuse: true,
  feedback: [{ title: "unverified" }], stats: { length: 3 },
});
assert.deepEqual(resumed.scores, draft.draftScores);
assert.equal(resumed.review.comment, draft.comment);
assert.deepEqual(resumed.review.weights, draft.weights);
assert.equal(resumed.review.policy, draft.policy);
assert.equal(resumed.review.stats.paragraphs, 2);
assert.equal(resumed.review.approved, false);
assert.equal(resumed.review.approvedAt, undefined);
assert.equal(resumed.review.allowReuse, undefined);
assert.equal(resumed.review.scores, null);
assert.deepEqual(resumed.review.feedback, []);
const full = await read({ ...draft, scores: [0, 20, 10, 5, 19] });
assert.deepEqual(full.scores, [0, 20, 10, 5, 19]);
assert.equal(full.review.scores, null);
const example = createReview("zh", sample.title, sample.text, sample.policy);
const saved = await read({ ...record, report: {
  ...example, approved: true, feedback: [], scores: [30, 25, 20, 15, 10],
} });
assert.deepEqual(saved.review.feedback, sample.feedback);
assert.deepEqual(saved.review.scores, sample.scores);
assert.equal(saved.review.approved, false);
assert.equal(saved.scores[0], 30);
await assert.rejects(read({ ...example, text: "替换原文" }));
for (const invalid of [
  { policy: "unknown" }, { weights: [100] }, { rubric: "unknown" },
  { comment: "a".repeat(2001) }, { text: " " }, { text: "😀".repeat(15001) },
  { title: "a".repeat(101) }, { draftScores: [0, 21, null, null, 15] },
  { draftScores: ["1", null, 10, 5, 19] }, { scores: [0, null, 10, 5, 19] },
  { scores: [0, 1.5, 10, 5, 19] }, { scores: [-1] }, { knowledgeRelease: "v99" },
]) await assert.rejects(read({ ...draft, ...invalid }));
await assert.rejects(readReviewFile(new Blob(["{"])), /无法读取/);
await assert.rejects(readReviewFile(new Blob([new Uint8Array([0xff])])), /无法读取/);
await assert.rejects(readReviewFile({ size: 256 * 1024 + 1 }), /256 KB/);
console.log("PASS: local draft recovery, trusted scoring baseline and invalid file handling");
