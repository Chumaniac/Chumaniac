import { analyzeInput, samples } from "./data.js";
export const HISTORY_KEY = "inkwise.demo.history.v1";
const manualRubric = "自定义内容 · 教师量规待确认";

// Keep the original scores separate from the teacher's edits. Confirmation
// compares against the built-in example, never against values supplied by a file.
export function createReview(key, title, text, policy, manualOnly = false) {
  const sample = samples[key];
  const matched = !manualOnly && sample.text === text &&
    sample.title === title && sample.policy === policy;
  return {
    mode: matched ? "synthetic-example" : "manual-review",
    title: title || "未命名作文",
    text,
    stats: analyzeInput(text),
    policy,
    rubric: matched ? sample.rubric : manualRubric,
    scores: matched && sample.scores ? [...sample.scores] : null,
    weights: [...sample.weights],
    feedback: matched ? sample.feedback : [],
    summary: matched ? sample.summary : "文本已准备好，等待教师评定。",
    approved: false,
    comment: "",
    knowledgeRelease: "demo-v0.1",
  };
}

// Positions are checked against the exact original, even for repeated sentences.
function marginsFor(r) {
  const marks = r.margins ?? [];
  if (!Array.isArray(marks) || marks.length > 24) throw Error("旁批数量超出限制。");
  let end = 0;
  return marks.map(mark => {
    const {at, quote, body} = mark || {};
    if (!Number.isInteger(at) || at < end || typeof quote !== "string" ||
        !quote.trim() || quote.length > 500 || !r.text.startsWith(quote, at) ||
        typeof body !== "string" || body.length > 500)
      throw Error("旁批与原文不匹配，请检查文件。");
    end = at + quote.length;
    return {at, quote, body};
  });
}

export async function readReviewFile(file) {
  if (file.size > 256 * 1024) throw Error("文件超过 256 KB，请选择一份网页导出的评阅文件。");
  let data;
  try {
    const bytes = await file.arrayBuffer();
    data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw Error("无法读取文件，请选择墨评网页导出的 JSON 草稿或报告。");
  }
  // A download from saved examples has an envelope. Never restore its id,
  // approval, timestamps, feedback, statistics or arbitrary extra fields.
  const r = data?.report ?? data;
  const manual = r?.mode === "manual-review";
  const choices = Object.entries(samples);
  if (
    r?.knowledgeRelease !== "demo-v0.1" ||
    (!manual && r.mode !== "synthetic-example") ||
    typeof r.title !== "string" || !r.title || r.title.length > 100 || /[\r\n]/.test(r.title) ||
    typeof r.text !== "string" || r.text.includes("\r") ||
    typeof r.comment !== "string" || r.comment.length > 2000 || r.comment.includes("\r") ||
    !choices.some(([, s]) => s.policy === r.policy)
  ) throw Error("请选择墨评网页导出的单份 JSON 草稿或报告。");

  // In earlier exports the language rule and score weights were independent.
  const matches = choices.filter(([, s]) =>
    Array.isArray(r.weights) && r.weights.length === s.weights.length &&
    s.weights.every((v, i) => v === r.weights[i]) &&
    (manual || (r.title === s.title && r.text === s.text && r.policy === s.policy))
  );
  const selected = matches.find(([, s]) => s.policy === r.policy) ?? matches[0];
  if (!selected) throw Error("评分标准或示例原文不匹配，请检查文件。");
  const [key] = selected;
  const review = createReview(key, r.title, r.text, r.policy, manual);
  if (r.rubric !== review.rubric) throw Error("评分标准不匹配，请检查文件。");
  const partial = r.scores === null;
  const scores = partial && r.draftScores === undefined
    ? review.weights.map(() => null)
    : partial ? r.draftScores : r.scores;
  if (!Array.isArray(scores) || scores.length !== review.weights.length ||
      scores.some((v, i) => !(partial && v === null) &&
        (!Number.isInteger(v) || v < 0 || v > review.weights[i]))) {
    throw Error("分数缺失或超出范围，请检查文件。");
  }
  if (r.margins !== undefined) review.margins = marginsFor(r);
  review.comment = r.comment;
  return { key, review, scores };
}

export function parseHistory(raw) {
  if (raw === null) return [];
  if (!raw) throw Error("已保存的报告格式不正确，原记录已保留。");
  if (raw.length > 400000) throw Error("已保存的报告超过容量限制，原记录已保留。");
  const value = JSON.parse(raw);
  if (
    value.version !== 1 ||
    !Array.isArray(value.items) ||
    value.items.length > 10
  )
    throw Error("已保存的报告格式不正确，原记录已保留。");
  for (const item of value.items) {
    const r = item?.report,
      s = Object.values(samples).find(
        (s) =>
          s.text === r?.text && s.title === r?.title && s.policy === r?.policy,
      );
    if (
      !s ||
      r.mode !== "synthetic-example" ||
      typeof r.approved !== "boolean" ||
      typeof r.comment !== "string" ||
      r.comment.length > 2000 ||
      JSON.stringify(r.weights) !== JSON.stringify(s.weights) ||
      JSON.stringify(r.feedback) !== JSON.stringify(s.feedback) ||
      r.rubric !== s.rubric ||
      typeof item.id !== "string" ||
      item.id.length > 64 ||
      !Number.isFinite(Date.parse(item.savedAt)) ||
      (r.scores !== null &&
        (!Array.isArray(r.scores) ||
          r.scores.length !== 5 ||
          r.scores.some(
            (v, i) => !Number.isInteger(v) || v < 0 || v > s.weights[i],
          )))
    )
      throw Error("历史记录内容校验失败，未载入原文。");
    if (r.margins !== undefined) r.margins = marginsFor(r);
  }
  return value.items;
}
