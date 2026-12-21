export type NoteSummary = {
  schema: "ordarc.note-summary/v1";
  sources: string[];
  observations: string[];
  nextSteps: string[];
  paragraphs: string[];
};
// Literal section grouping, with no inference or business calculation. Recomputed for every saved version.
export function summarizeNote(text: string): NoteSummary {
  if (typeof text !== "string" || text.length > 20000)
    throw Error("记录正文最多20,000字符。");
  const result: NoteSummary = {
    schema: "ordarc.note-summary/v1",
    sources: [],
    observations: [],
    nextSteps: [],
    paragraphs: [],
  };
  let section: keyof Omit<NoteSummary, "schema"> = "paragraphs";
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const match = line.match(/^(材料|资料来源|来源|问题|观察|结论|下一步|待办)\s*[:：]\s*(.*)$/s);
    if (!match) {
      result[section].push(line);
      continue;
    }
    section = ["材料", "资料来源", "来源"].includes(match[1]!)
      ? "sources"
      : ["下一步", "待办"].includes(match[1]!)
        ? "nextSteps"
        : "observations";
    if (match[2]) result[section].push(match[2]);
  }
  return result;
}


// Search saved text only. Keep offsets in the original UTF-16 string for textarea selection.
export function searchNotes<T extends {title:string;kind:string;notes:string}>(items:T[], query:string) {
  const term = query.trim();
  if (!term) return items.map(note => ({note, hit:null}));
  const literal = new RegExp(term.replace(/[.*+?^$}{()|[\]\\]/g, "\\$&"), "iu");
  return items.flatMap(note => {
    const hit = literal.exec(note.notes);
    return hit || literal.test(note.title) || literal.test(note.kind) ? [{note,hit}] : [];
  });
}
