import { filterSourceEvents } from "./source-filter.js";
// Export only the bounded, already authorized page; never include raw payloads or credentials.
export function sourceExport(events, filters, scope) {
  if (!Array.isArray(events) || events.length > 500)
    throw Error("当前页来源数量超过导出上限。");
  const rows = filterSourceEvents(events, filters, []).rows.map((e) => ({
    eventId: e.eventId,
    eventType: e.eventType,
    occurredAt: e.occurredAt,
    deviceId: e.deviceId,
    imageAvailable: Boolean(e.imageAvailable),
  }));
  return {
    schema: "marine.source-page/v1",
    siteId: String(scope.siteId).slice(0, 128),
    dataSource: ["synthetic","field"].includes(scope.dataSource) ? scope.dataSource : "unconfirmed",

    coverage: "当前已载入页，未加载页不在此导出中；数据来源请以站点登记为准",
    exportedAt: new Date().toISOString(),
    rows,
  };
}
function cell(value) {
  const text = String(value ?? "");
  const literal = typeof value === "string" && (/^\s*[=+@-]/u.test(text) || /^[\t\r\n]/.test(text)) ? "'" + text : text;
  return '"' + literal.replaceAll('"', '""') + '"';
}
export function geographyCsv(snapshot, cached) {
  const generated = new Date(typeof snapshot.generatedAt === "number" ? snapshot.generatedAt * 1000 : NaN);
  const timestamp = Number.isFinite(generated.getTime()) ? generated.toISOString() : "";
  const headings = ["站点", "聚合经度", "聚合纬度", "观测数", "数据来源", "看板筛选站点", "看板筛选物种", "快照生成时间 UTC", "读取方式"];
  const rows = snapshot.siteLocations.map(p => [p.siteId, p.longitude, p.latitude, p.count,
    p.dataSource === "synthetic" ? "合成" : p.dataSource === "field" ? "现场" : "未确认",
    snapshot.siteId, snapshot.speciesId, timestamp, cached ? "缓存快照" : "服务响应"]);
  return "\uFEFF" + [headings, ...rows].map(row => row.map(cell).join(",")).join("\r\n");
}
export function sourceCsv(packet) {
  const fields = [
    "eventId",
    "eventType",
    "occurredAt",
    "deviceId",
    "imageAvailable",
  ];
  return (
    "\ufeff" +
    [
      fields.join(","),
      ...packet.rows.map((r) => fields.map((k) => cell(r[k])).join(",")),
    ].join("\r\n")
  );
}

export function sourceScopeMatches(binding, actor, siteId) {
 return Boolean(binding && actor && typeof actor.scopeHash === 'string' && actor.scopeHash && binding.scopeHash === actor.scopeHash && binding.siteId === siteId);
}
