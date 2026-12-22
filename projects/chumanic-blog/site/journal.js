const PROFILE_SCHEMA = "chumanic.journal.reading-profile/v1";
const PREFERENCE_VALUES = {
  size: ["normal", "large", "largest"],
  spacing: ["normal", "relaxed"],
  measure: ["normal", "narrow"],
};
function hasKeys(value, keys) {
  return (
    value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.keys(value).sort().join(",") === [...keys].sort().join(",")
  );
}
export function parseReadingProfile(value, articleIds) {
  if (
    !hasKeys(value, ["schema", "articleId", "prefs"]) ||
    value.schema !== PROFILE_SCHEMA
  )
    throw Error("PROFILE_FORMAT");
  if (
    typeof value.articleId !== "string" ||
    !articleIds.includes(value.articleId)
  )
    throw Error("PROFILE_ARTICLE");
  if (
    !hasKeys(value.prefs, Object.keys(PREFERENCE_VALUES)) ||
    !Object.entries(PREFERENCE_VALUES).every(([key, values]) =>
      values.includes(value.prefs[key]),
    )
  )
    throw Error("PROFILE_PREFS");
  return {
    schema: PROFILE_SCHEMA,
    articleId: value.articleId,
    prefs: {
      size: value.prefs.size,
      spacing: value.prefs.spacing,
      measure: value.prefs.measure,
    },
  };
}
export function readingProfile(articleId, prefs, articleIds) {
  return parseReadingProfile(
    { schema: PROFILE_SCHEMA, articleId, prefs },
    articleIds,
  );
}

// The page keeps one complete article readable when scripts are unavailable.
// The guard also lets native Node tests exercise the actual profile schema.
if (typeof document !== "undefined") {
  const articles = [
    {
      id: "edit",
      title: "留一份能核对的输入",
      section: "开发笔记",
      body: [
        "对账最常见的分歧发生在输入端。拿一张领料单，把应有数量和实收数量并排，先看看哪些行有差异。",
        "同事复查时，需要的是那张原始单据、当时的两列数字，以及采用的计算规则。保存输入之后，再保存结果。",
      ],
    },
    {
      id: "warn",
      title: "读懂一次检查的警告",
      section: "工具手记",
      body: [
        "目录检查通过后，报告里可能仍然写着一项警告。打开对应文件，找到触发检查的声明，再判断是否需要修改。",
        "把检查范围和未确认的条件写进记录。过一周回来，仍能看出当时核对了哪部分内容。",
      ],
    },
    {
      id: "offline",
      title: "断网时还能看到什么",
      section: "界面观察",
      body: [
        "在一份离线记录上，最后更新时间和数据来源比一个闪动的圆圈更有用。",
        "保留最后一份成功结果，说明哪些操作需要恢复连接，并提供可以主动重试的入口。",
      ],
    },
  ];
  const byId = (id) => document.getElementById(id),
    key = "chumanic.journal.sample.v1";
  const hasBackup = Boolean(
    byId("profile-import") && byId("profile-export") && byId("profile-status"),
  );
  let current = articles[0].id,
    displayed,
    importEpoch = 0,
    activeReader = null,
    readTimer = null,
    downloadURL = null,
    downloadTimer = null;
  try {
    const saved = localStorage.getItem(key);
    if (articles.some((a) => a.id === saved)) current = saved;
  } catch {
    /* Reading stays available without storage. */
  }
  function backupControls() {
    if (!hasBackup) return;
    byId("profile-import").disabled = Boolean(activeReader);
    byId("profile-cancel").hidden = !activeReader;
    byId("profile-export").disabled = Boolean(activeReader) || !displayed;
    byId("profile-status").setAttribute(
      "aria-busy",
      String(Boolean(activeReader)),
    );
  }
  function cancelImport(message) {
    if (!activeReader) return;
    importEpoch++;
    const reader = activeReader;
    activeReader = null;
    clearTimeout(readTimer);
    readTimer = null;
    reader.onload = reader.onerror = reader.onabort = null;
    reader.abort();
    backupControls();
    byId("profile-status").textContent = message;
  }
  function finishRead(reader, epoch) {
    if (epoch !== importEpoch || reader !== activeReader) return false;
    clearTimeout(readTimer);
    readTimer = null;
    reader.onload = reader.onerror = reader.onabort = null;
    activeReader = null;
    backupControls();
    return true;
  }
  function highlight(node, text, query) {
    node.replaceChildren();
    if (!query) {
      node.textContent = text;
      return;
    }
    let from = 0;
    const pattern = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "giu");
    for (const match of text.matchAll(pattern)) {
      const mark = document.createElement("mark");
      mark.textContent = match[0];
      node.append(text.slice(from, match.index), mark);
      from = match.index + match[0].length;
    }
    node.append(text.slice(from));
  }
  const night = byId("night");
  const systemNight = matchMedia("(prefers-color-scheme:dark)");
  function setNight(on) {
    document.documentElement.classList.toggle("night",on);
    night.setAttribute("aria-pressed",String(on));
  }
  const followNight = () => setNight(systemNight.matches);
  followNight();
  systemNight.addEventListener("change",followNight);
  night.onclick = () => {
    systemNight.removeEventListener("change",followNight);
    setNight(night.getAttribute("aria-pressed") !== "true");
  };
  const focusButton = byId("focus-reading");
  const settings = document.querySelector(".reading-settings");
  function finishType() {
    settings.open = false;
    settings.querySelector("summary").focus({preventScroll:true});
  }
  byId("finish-type").onclick = finishType;
  let paragraph;
  function rememberParagraph() {
    const line = Math.max(0, document.querySelector(".reading-bar").getBoundingClientRect().bottom);
    const next = Array.from(byId("body").children).find(p => p.getBoundingClientRect().bottom > line);
    if (paragraph?.node !== next) {
      paragraph?.node.removeAttribute("data-reading");
      next?.setAttribute("data-reading", "");
    }
    paragraph = next && {node:next, top:next.getBoundingClientRect().top};
  }
  function keepReadingPosition() {
    if (!settings.open || !paragraph?.node.isConnected || !window.scrollY) return;
    const shift = paragraph.node.getBoundingClientRect().top - paragraph.top;
    if (Math.abs(shift) >= 1) window.scrollBy({top:shift, behavior:"instant"});
  }
  settings.addEventListener("toggle", () => {
    if (settings.open) {
      closeDirectory();
      rememberParagraph();
      window.addEventListener("scroll", rememberParagraph, {passive:true});
    } else {
      window.removeEventListener("scroll", rememberParagraph);
      paragraph?.node.removeAttribute("data-reading");
      paragraph = undefined;
    }
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && !e.isComposing && settings.open) {
      e.preventDefault();
      finishType();
    }
  });
  document.addEventListener("click", e => {
    if (settings.open && !settings.contains(e.target) && !night.contains(e.target)) settings.open = false;
  });
  function focusReading(on) {
    settings.open = false;
    closeDirectory();
    document.body.classList.toggle("focused", on);
    focusButton.setAttribute("aria-pressed", String(on));
    focusButton.querySelector("span").textContent = on ? "退出专注" : "专注阅读";
    focusButton.focus({preventScroll: true});
  }
  focusButton.onclick = () => focusReading(!document.body.classList.contains("focused"));
  document.addEventListener("keydown", event => {
    if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
    if (!document.body.classList.contains("focused")) return;
    if (event.key === "Escape") focusReading(false);
    if (event.target.closest("input,select,textarea,[contenteditable]") || event.repeat) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      byId(event.key === "ArrowLeft" ? "previous" : "next").click();
    }
  });
  let hits = [], activeHit = -1;
  function showHit(index, reveal = true) {
    hits[activeHit]?.removeAttribute("data-current");
    activeHit = hits.length ? (index + hits.length) % hits.length : -1;
    byId("hit-count").textContent = hits.length ? (activeHit+1) + " / " + hits.length : "0 处";
    if (activeHit < 0) return;
    hits[activeHit].setAttribute("data-current", "");
    if (reveal) hits[activeHit].scrollIntoView({block:"center",inline:"nearest"});
  }
  byId("hit-prev").onclick = () => showHit(activeHit-1);
  byId("hit-next").onclick = () => showHit(activeHit+1);
  byId("reset-query").onclick = () => {
    if (displayed) current = displayed;
    byId("query").value = "";
    render();
    byId("reading").focus({preventScroll:true});
  };
  byId("query").addEventListener("keydown", e => {
    if (e.isComposing || e.key !== "Enter" || !hits.length) return;
    e.preventDefault();
    if (byId("directory-toggle").getAttribute("aria-expanded") === "true") {
      closeDirectory();
      byId("reading").focus({preventScroll:true});
      showHit(e.shiftKey ? hits.length-1 : 0);
    } else showHit(activeHit+(e.shiftKey ? -1 : 1));
  });
  function render() {
    cancelImport("已停止导入。");
    const query = byId("query").value.trim().toLowerCase(),
      matches = articles.filter((a) =>
        [a.title, ...a.body].some(text => text.toLowerCase().includes(query)),
      );
    const list = byId("list");
    list.replaceChildren();
    const article = matches.find((item) => item.id === current) ?? matches[0];
    displayed = article?.id;
    for (const article of matches) {
      const button = document.createElement("button");
      highlight(button, article.title, query);
      if (article.id === displayed) button.setAttribute("aria-current", "page");
      const category = document.createElement("small");
      category.textContent = article.section;
      button.append(category);
      button.onclick = () => {
        current = article.id;
        render();
        closeDirectory();
        const reading = byId("reading");
        reading.focus({preventScroll:true});
        reading.scrollIntoView({block:"start"});
      };
      list.append(button);
    }
    byId("body").replaceChildren();
    byId("note").textContent = "";
    byId("section").textContent = article?.section || "";
    highlight(byId("title"), article?.title || "没有匹配的文章", article ? query : "");
    byId("article-index").textContent = article ? (matches.indexOf(article)+1) + " / " + matches.length : "";
    focusButton.hidden = !article;
    byId("remember").hidden = !article;
    if (!matches.length) {
      const empty = document.createElement("p");
      empty.textContent = "没有匹配的文章，请换个词或清空搜索。";
      empty.className = "directory-empty";
      list.append(empty);
    }
    const index = matches.indexOf(article);
    for (const [id, offset] of [
      ["previous", -1],
      ["next", 1],
    ]) {
      const next = matches[index + offset];
      const control = byId(id);
      control.disabled = !article || !next;
      control.textContent = offset < 0 ? "← 上一篇" : "下一篇 →";
      if (article && next) {
        const label = document.createElement("small");
        label.textContent = next.title;
        control.append(label);
      }
      byId(id).onclick = () => {
        if (next) {
          current = next.id;
          render();
          closeDirectory();
          const reading = byId("reading");
          reading.focus({preventScroll:true});
          reading.scrollIntoView({block:"start"});
        }
      };
    }
    for (const text of article?.body || []) {
      const p = document.createElement("p");
      highlight(p, text, query);
      byId("body").append(p);
    }
    hits = Array.from(document.querySelectorAll("#title mark, #body mark"));
    byId("reading-find").hidden = !query;
    byId("find-label").textContent = byId("query").value.trim();
    byId("hit-prev").disabled = byId("hit-next").disabled = hits.length < 2;
    showHit(0, false);
    backupControls();
  }
  function closeDirectory() {
    document.querySelector("aside").dataset.open = "false";
    byId("directory-toggle").setAttribute("aria-expanded", "false");
  }
  byId("directory-toggle").onclick = () => {
    const open =
      byId("directory-toggle").getAttribute("aria-expanded") !== "true";
    document.querySelector("aside").dataset.open = String(open);
    byId("directory-toggle").setAttribute("aria-expanded", String(open));
    if (open) {
      settings.open = false;
      byId("query").focus();
    }
  };
  byId("directory").addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeDirectory();
      byId("directory-toggle").focus();
    }
  });
  byId("query").addEventListener("input", render);
  byId("remember").onclick = () => {
    cancelImport("已停止导入。");
    if (!displayed) return;
    current = displayed;
    try {
      localStorage.setItem(key, current);
      byId("note").textContent = "已记住，下次打开会回到这篇文章。";
    } catch {
      byId("note").textContent = "浏览器未允许保存，仍可继续阅读。";
    }
  };
  render();
  const preferenceKey = "chumanic.journal.preferences.v1",
    controls = Array.from(byId("preferences").querySelectorAll("select"));
  try {
    const saved = JSON.parse(localStorage.getItem(preferenceKey) || "{}");
    for (const control of controls) {
      const value = saved?.[control.id];
      if (Array.from(control.options).some((option) => option.value === value))
        control.value = value;
    }
  } catch {
    /* Native selects remain usable. */
  }
  function savePreferences() {
    keepReadingPosition();
    cancelImport("已停止导入。");
    try {
      localStorage.setItem(
        preferenceKey,
        JSON.stringify(
          Object.fromEntries(controls.map((c) => [c.id, c.value])),
        ),
      );
      byId("pref-status").textContent = "已保存。";
    } catch {
      byId("pref-status").textContent = "已应用到本页，浏览器未允许保存。";
    }
  }
  byId("preferences").addEventListener("change", savePreferences);
  byId("preferences").addEventListener("reset", () => {
    requestAnimationFrame(keepReadingPosition);
    cancelImport("已停止导入。");
    try {
      localStorage.removeItem(preferenceKey);
      byId("pref-status").textContent = "已恢复默认。";
    } catch {
      byId("pref-status").textContent =
        "本页已恢复默认，浏览器未允许清除记录。";
    }
  });
  function releaseDownload() {
    clearTimeout(downloadTimer);
    if (downloadURL) URL.revokeObjectURL(downloadURL);
    downloadURL = null;
  }
  if (hasBackup) {
    byId("profile-export").onclick = () => {
      if (!displayed) return;
      const profile = readingProfile(
        displayed,
        Object.fromEntries(controls.map((c) => [c.id, c.value])),
        articles.map((a) => a.id),
      );
      releaseDownload();
      downloadURL = URL.createObjectURL(
        new Blob([JSON.stringify(profile, null, 2) + "\n"], {
          type: "application/json",
        }),
      );
      const link = document.createElement("a");
      link.href = downloadURL;
      link.download = "journal-reading-profile.json";
      document.body.append(link);
      link.click();
      link.remove();
      downloadTimer = setTimeout(releaseDownload, 1000);
      byId("profile-status").textContent = "已导出。";
    };
    byId("profile-cancel").onclick = () => cancelImport("已取消导入。");
    byId("profile-import").onchange = (event) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (!file || activeReader) return;
      if (file.size > 8192) {
        byId("profile-status").textContent =
          "文件超过 8 KiB，不是本页导出的设置文件，没有导入。";
        return;
      }
      const reader = new FileReader(),
        epoch = ++importEpoch;
      activeReader = reader;
      backupControls();
      byId("profile-status").textContent = "正在读取文件…";
      reader.onload = () => {
        if (epoch !== importEpoch || reader !== activeReader) return;
        try {
          if (typeof reader.result !== "string") throw Error("PROFILE_FORMAT");
          const p = parseReadingProfile(
            JSON.parse(reader.result),
            articles.map((a) => a.id),
          );
          if (!finishRead(reader, epoch)) return;
          for (const control of controls) control.value = p.prefs[control.id];
          current = p.articleId;
          byId("query").value = "";
          render();
          closeDirectory();
          try {
            localStorage.setItem(key, current);
            localStorage.setItem(preferenceKey, JSON.stringify(p.prefs));
            byId("profile-status").textContent = "已导入并保存。";
          } catch {
            byId("profile-status").textContent =
              "已导入到本页，浏览器未允许保存。";
          }
          document.querySelector("article").focus();
        } catch (error) {
          if (finishRead(reader, epoch)) {
            const messages = {
              PROFILE_ARTICLE: "文件里的文章不在当前目录中，没有导入。",
              PROFILE_PREFS: "文件里的排版设置这一版不支持，没有导入。",
            };
            byId("profile-status").textContent =
              messages[error?.message] ||
              "这不是本页导出的设置文件，没有导入。";
          }
        }
      };
      reader.onerror = () => {
        if (finishRead(reader, epoch))
          byId("profile-status").textContent = "读不了这个文件，请重新选择。";
      };
      reader.onabort = () => {
        if (finishRead(reader, epoch))
          byId("profile-status").textContent = "已停止导入。";
      };
      readTimer = setTimeout(() => {
        if (epoch === importEpoch && reader === activeReader)
          cancelImport("读取超时，请重新选择文件。");
      }, 5000);
      try {
        reader.readAsText(file, "utf-8");
      } catch {
        if (finishRead(reader, epoch))
          byId("profile-status").textContent = "读不了这个文件，请重新选择。";
      }
    };
  }
  window.addEventListener("pagehide", () => {
    cancelImport("已停止导入。");
    releaseDownload();
  });
  for (const element of document.querySelectorAll("[data-requires-js]"))
    element.disabled = false;
  byId("reader-loading")?.setAttribute("hidden", "");
  backupControls();
}
