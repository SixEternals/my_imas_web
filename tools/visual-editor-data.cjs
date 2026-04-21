const fs = require("node:fs/promises");
const path = require("node:path");

const rootDir = process.cwd();
const visualDataFile = path.join(rootDir, "source/_data/visual-sections.json");
const visualUploadDir = path.join(rootDir, "source/uploads/visual");
const visualBackupFile = path.join(rootDir, "source/_data/visual-sections.backup.json");
const MAX_HISTORY_ENTRIES = 10;

const clone = (value) => JSON.parse(JSON.stringify(value));

const createSectionId = (index) => `section-${String(index + 1).padStart(3, "0")}`;

const createHistoryId = () => `version-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const normalizeText = (value, fallback = "") => String(value || fallback).trim();

const normalizePageId = (value, fallback = "home") => {
  const normalized = String(value || fallback)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return normalized || fallback;
};

const DEFAULT_PAGE_DEFINITIONS = [
  {
    id: "home",
    label: "首页自由区块",
    path: "/",
    sections: [
      {
        id: "section-001",
        type: "feature-banner",
        label: "默认开场横幅",
        props: {
          kicker: "Visual Stage",
          title: "这里是 GrapesJS 驱动的自由区块区域",
          body: "这一块将来可以通过可视化编辑器继续拖拽、改布局、加元素，不再只依赖写死的模板结构。",
          buttonLabel: "继续查看时间轴",
          buttonHref: "#timeline"
        }
      }
    ]
  },
  {
    id: "about",
    label: "关于页扩展区",
    path: "/about/",
    sections: []
  }
];

const getDefaultPageDefinition = (pageId) => {
  const normalizedPageId = normalizePageId(pageId);
  return (
    DEFAULT_PAGE_DEFINITIONS.find((item) => item.id === normalizedPageId) || {
      id: normalizedPageId,
      label: `${normalizedPageId} 页面扩展区`,
      path: `/${normalizedPageId}/`,
      sections: []
    }
  );
};

const createDefaultPageContent = (pageId) => {
  const definition = getDefaultPageDefinition(pageId);
  return {
    id: definition.id,
    label: definition.label,
    path: definition.path,
    sections: clone(definition.sections),
    updatedAt: "",
    history: []
  };
};

const normalizeSection = (section, index) => {
  const type = normalizeText(section && section.type, "text");
  const id = normalizeText(section && section.id, createSectionId(index));
  const label = normalizeText(section && section.label, "");
  const props = section && typeof section.props === "object" ? section.props : {};

  if (type === "image-card") {
    return {
      id,
      type,
      label,
      props: {
        src: normalizeText(props.src, "/uploads/timeline/stage1.jpg"),
        alt: normalizeText(props.alt, "示例图片"),
        title: normalizeText(props.title, "图片区块标题"),
        body: normalizeText(props.body, "可以继续补一段说明。"),
        caption: normalizeText(props.caption, "")
      }
    };
  }

  if (type === "two-columns") {
    return {
      id,
      type,
      label,
      props: {
        leftTitle: normalizeText(props.leftTitle, "左侧内容"),
        leftBody: normalizeText(props.leftBody, "这里写左边。"),
        rightTitle: normalizeText(props.rightTitle, "右侧内容"),
        rightBody: normalizeText(props.rightBody, "这里写右边。")
      }
    };
  }

  if (type === "feature-banner") {
    return {
      id,
      type,
      label,
      props: {
        kicker: normalizeText(props.kicker, "Feature Banner"),
        title: normalizeText(props.title, "这里是一个更完整的开场模板"),
        body: normalizeText(props.body, "适合放首页开场、阶段引导或某个主视觉说明。"),
        buttonLabel: normalizeText(props.buttonLabel, "查看详情"),
        buttonHref: normalizeText(props.buttonHref, "#")
      }
    };
  }

  if (type === "quote") {
    return {
      id,
      type,
      label,
      props: {
        quote: normalizeText(props.quote, "把一句最重要的话单独拿出来，会比堆很多说明更有记忆点。"),
        author: normalizeText(props.author, "署名或补充说明")
      }
    };
  }

  if (type === "button-row") {
    return {
      id,
      type,
      label,
      props: {
        label: normalizeText(props.label, "查看时间轴"),
        href: normalizeText(props.href, "#timeline")
      }
    };
  }

  if (type === "spacer") {
    const height = Number(props.height);
    return {
      id,
      type,
      label,
      props: {
        height: Number.isFinite(height) ? Math.min(240, Math.max(24, Math.round(height))) : 48
      }
    };
  }

  return {
    id,
    type: "text",
    label,
    props: {
      kicker: normalizeText(props.kicker, "New Text"),
      title: normalizeText(props.title, "这里写新的标题"),
      body: normalizeText(props.body, "这里写一段说明，适合放独立介绍、阶段总结或额外说明。")
    }
  };
};

const normalizeHistoryEntry = (entry, index) => {
  const history = entry && typeof entry === "object" ? entry : {};
  return {
    id: normalizeText(history.id, `${createHistoryId()}-${index + 1}`),
    createdAt: normalizeText(history.createdAt),
    sections: Array.isArray(history.sections) ? history.sections.map(normalizeSection) : []
  };
};

const normalizePageContent = (pageId, raw) => {
  const definition = getDefaultPageDefinition(pageId);
  const page = raw && typeof raw === "object" ? raw : {};
  const sections = Array.isArray(page.sections) ? page.sections : definition.sections;
  const history = Array.isArray(page.history) ? page.history : [];

  return {
    id: definition.id,
    label: normalizeText(page.label, definition.label),
    path: normalizeText(page.path, definition.path),
    sections: sections.map(normalizeSection),
    updatedAt: normalizeText(page.updatedAt),
    history: history.map(normalizeHistoryEntry).slice(0, MAX_HISTORY_ENTRIES)
  };
};

const normalizeVisualContent = (raw) => {
  const content = raw && typeof raw === "object" ? raw : {};
  const pages = {};
  const pageSources = content.pages && typeof content.pages === "object" ? content.pages : {};
  const pageIds = new Set(DEFAULT_PAGE_DEFINITIONS.map((item) => item.id));

  if (!content.pages && Array.isArray(content.sections)) {
    pageSources.home = {
      label: getDefaultPageDefinition("home").label,
      path: getDefaultPageDefinition("home").path,
      sections: content.sections,
      updatedAt: content.updatedAt,
      history: []
    };
  }

  Object.keys(pageSources).forEach((pageId) => pageIds.add(normalizePageId(pageId)));

  pageIds.forEach((pageId) => {
    pages[pageId] = normalizePageContent(pageId, pageSources[pageId]);
  });

  return {
    version: 2,
    pages
  };
};

const ensurePage = (content, pageId) => {
  const normalizedPageId = normalizePageId(pageId);
  if (!content.pages[normalizedPageId]) {
    content.pages[normalizedPageId] = createDefaultPageContent(normalizedPageId);
  }
  return content.pages[normalizedPageId];
};

const createVersionEntry = (page) => ({
  id: createHistoryId(),
  createdAt: normalizeText(page.updatedAt, new Date().toISOString()),
  sections: clone(page.sections || [])
});

const writeBackupFile = async (data) => {
  await fs.writeFile(visualBackupFile, `${JSON.stringify(data, null, 2)}\n`);
};

const readVisualContent = async () => {
  try {
    const raw = await fs.readFile(visualDataFile, "utf8");
    return normalizeVisualContent(JSON.parse(raw));
  } catch (error) {
    if (error && error.code === "ENOENT") {
      return normalizeVisualContent({});
    }
    throw error;
  }
};

const writeVisualDataFile = async (content) => {
  await fs.writeFile(visualDataFile, `${JSON.stringify(content, null, 2)}\n`);
};

const listVisualPages = (content) =>
  Object.values(content.pages || {}).map((page) => ({
    id: page.id,
    label: page.label,
    path: page.path,
    updatedAt: page.updatedAt,
    sectionCount: Array.isArray(page.sections) ? page.sections.length : 0,
    historyCount: Array.isArray(page.history) ? page.history.length : 0
  }));

const listVisualVersions = (content, pageId = "home") => {
  const page = ensurePage(content, pageId);
  const currentVersion = {
    id: "current",
    createdAt: page.updatedAt,
    sectionCount: page.sections.length,
    isCurrent: true
  };
  const history = page.history.map((entry) => ({
    id: entry.id,
    createdAt: entry.createdAt,
    sectionCount: Array.isArray(entry.sections) ? entry.sections.length : 0,
    isCurrent: false
  }));
  return [currentVersion, ...history];
};

const getVisualPage = async (pageId = "home") => {
  const content = await readVisualContent();
  const page = ensurePage(content, pageId);
  return {
    page: clone(page),
    pages: listVisualPages(content)
  };
};

const writeVisualContent = async (data, pageId = "home") => {
  const currentContent = await readVisualContent();
  const previousContent = clone(currentContent);
  const currentPage = ensurePage(currentContent, pageId);
  const normalizedPage = normalizePageContent(pageId, {
    ...currentPage,
    ...data,
    history: currentPage.history
  });

  if (JSON.stringify(currentPage.sections) !== JSON.stringify(normalizedPage.sections)) {
    normalizedPage.history = [createVersionEntry(currentPage), ...currentPage.history].slice(0, MAX_HISTORY_ENTRIES);
  } else {
    normalizedPage.history = clone(currentPage.history);
  }

  normalizedPage.updatedAt = new Date().toISOString();
  currentContent.pages[normalizedPage.id] = normalizedPage;

  await writeBackupFile(previousContent);
  await writeVisualDataFile(currentContent);

  return {
    page: clone(normalizedPage),
    pages: listVisualPages(currentContent)
  };
};

const readVisualBackup = async () => {
  try {
    const raw = await fs.readFile(visualBackupFile, "utf8");
    return normalizeVisualContent(JSON.parse(raw));
  } catch (error) {
    if (error && error.code === "ENOENT") {
      return null;
    }
    throw error;
  }
};

const readVisualHistory = async (pageId = "home") => {
  const content = await readVisualContent();
  return listVisualVersions(content, pageId);
};

const restoreVisualVersion = async (pageId = "home", versionId = "") => {
  const currentContent = await readVisualContent();
  const previousContent = clone(currentContent);
  const currentPage = ensurePage(currentContent, pageId);
  const targetId = normalizeText(versionId, currentPage.history[0] && currentPage.history[0].id);

  if (!targetId) {
    throw new Error("当前没有可回滚的历史版本");
  }

  const targetIndex = currentPage.history.findIndex((entry) => entry.id === targetId);
  if (targetIndex === -1) {
    throw new Error("未找到要回滚的版本");
  }

  const targetVersion = currentPage.history[targetIndex];
  const remainingHistory = currentPage.history.filter((entry) => entry.id !== targetId);
  const restoredPage = normalizePageContent(pageId, {
    ...currentPage,
    sections: targetVersion.sections,
    history: [createVersionEntry(currentPage), ...remainingHistory].slice(0, MAX_HISTORY_ENTRIES),
    updatedAt: new Date().toISOString()
  });

  currentContent.pages[restoredPage.id] = restoredPage;

  await writeBackupFile(previousContent);
  await writeVisualDataFile(currentContent);

  return {
    page: clone(restoredPage),
    pages: listVisualPages(currentContent)
  };
};

const restoreVisualBackup = async (pageId = "home") => {
  return restoreVisualVersion(pageId);
};

module.exports = {
  MAX_HISTORY_ENTRIES,
  DEFAULT_PAGE_DEFINITIONS,
  visualDataFile,
  visualUploadDir,
  visualBackupFile,
  normalizePageId,
  normalizeSection,
  normalizeVisualContent,
  readVisualBackup,
  readVisualContent,
  readVisualHistory,
  getVisualPage,
  listVisualPages,
  listVisualVersions,
  restoreVisualBackup,
  restoreVisualVersion,
  writeVisualContent
};
