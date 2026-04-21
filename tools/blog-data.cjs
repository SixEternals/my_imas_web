const fs = require("node:fs/promises");
const path = require("node:path");

const rootDir = process.cwd();
const postsDir = path.join(rootDir, "source/_posts");

const normalizeText = (value, fallback = "") => String(value || fallback).trim();

const zeroPad = (value) => String(value).padStart(2, "0");

const formatPostDate = (date = new Date()) =>
  `${date.getFullYear()}-${zeroPad(date.getMonth() + 1)}-${zeroPad(date.getDate())} ${zeroPad(date.getHours())}:${zeroPad(
    date.getMinutes()
  )}:${zeroPad(date.getSeconds())}`;

const toPostPath = (date, slug) =>
  `/${date.getFullYear()}/${zeroPad(date.getMonth() + 1)}/${zeroPad(date.getDate())}/${encodeURIComponent(slug)}/`;

const normalizePostSlug = (slug, title) => {
  const base = normalizeText(slug) || normalizeText(title);
  const ascii = base
    .toLowerCase()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return ascii || `post-${Date.now()}`;
};

const yamlString = (value) => JSON.stringify(String(value || ""));

const stripMarkdown = (value) =>
  String(value || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[.*?\]\(.*?\)/g, " ")
    .replace(/\[(.*?)\]\(.*?\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_>~-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const parseFrontMatter = (raw) => {
  const match = String(raw || "").match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    return { frontMatter: {}, body: String(raw || "") };
  }

  const frontMatter = {};
  let currentArrayKey = "";
  match[1].split(/\r?\n/).forEach((line) => {
    const arrayMatch = line.match(/^\s*-\s*(.+?)\s*$/);
    if (arrayMatch && currentArrayKey) {
      frontMatter[currentArrayKey].push(arrayMatch[1].replace(/^['"]|['"]$/g, ""));
      return;
    }

    const keyMatch = line.match(/^([A-Za-z0-9_]+):\s*(.*?)\s*$/);
    if (!keyMatch) {
      currentArrayKey = "";
      return;
    }

    const [, key, rawValue] = keyMatch;
    if (!rawValue) {
      frontMatter[key] = [];
      currentArrayKey = key;
      return;
    }

    frontMatter[key] = rawValue.replace(/^['"]|['"]$/g, "");
    currentArrayKey = "";
  });

  return {
    frontMatter,
    body: match[2] || ""
  };
};

const ensurePostsDir = async () => {
  await fs.mkdir(postsDir, { recursive: true });
};

const parsePostRecord = async (fileName) => {
  const fullPath = path.join(postsDir, fileName);
  const raw = await fs.readFile(fullPath, "utf8");
  const stats = await fs.stat(fullPath);
  const { frontMatter, body } = parseFrontMatter(raw);
  const slug = fileName.replace(/\.md$/i, "");
  const date = frontMatter.date ? new Date(frontMatter.date) : stats.mtime;
  const safeDate = Number.isNaN(date.getTime()) ? stats.mtime : date;
  const tags = Array.isArray(frontMatter.tags)
    ? frontMatter.tags
    : normalizeText(frontMatter.tags)
      ? [normalizeText(frontMatter.tags)]
      : [];
  const categories = Array.isArray(frontMatter.categories)
    ? frontMatter.categories
    : normalizeText(frontMatter.categories)
      ? [normalizeText(frontMatter.categories)]
      : [];
  const summary = normalizeText(frontMatter.summary) || stripMarkdown(body).slice(0, 140);

  return {
    title: normalizeText(frontMatter.title, slug),
    slug,
    summary,
    tags,
    categories,
    content: body.replace(/\s+$/, ""),
    date: safeDate.toISOString(),
    path: toPostPath(safeDate, slug),
    fileName,
    updatedAt: stats.mtime.toISOString()
  };
};

const buildPostFileContent = ({ title, date, summary, tags, categories, content }) => {
  const lines = [
    "---",
    `title: ${yamlString(title)}`,
    `date: ${formatPostDate(date)}`
  ];

  if (summary) {
    lines.push(`summary: ${yamlString(summary)}`);
  }

  if (tags.length) {
    lines.push("tags:");
    tags.forEach((tag) => lines.push(`  - ${yamlString(tag)}`));
  }

  if (categories.length) {
    lines.push("categories:");
    categories.forEach((category) => lines.push(`  - ${yamlString(category)}`));
  }

  lines.push("---", "", content, "");
  return `${lines.join("\n")}`;
};

const readBlogPosts = async () => {
  await ensurePostsDir();
  const files = (await fs.readdir(postsDir)).filter((name) => /\.md$/i.test(name)).sort().reverse();
  const posts = await Promise.all(files.map((fileName) => parsePostRecord(fileName)));

  return posts.sort((a, b) => b.date.localeCompare(a.date));
};

const readBlogPost = async (slug) => {
  await ensurePostsDir();
  const normalizedSlug = normalizePostSlug(slug, slug);
  const fileName = `${normalizedSlug}.md`;
  try {
    return await parsePostRecord(fileName);
  } catch (error) {
    if (error && error.code === "ENOENT") {
      throw new Error("未找到对应文章");
    }
    throw error;
  }
};

const createBlogPost = async (payload) => {
  await ensurePostsDir();
  const title = normalizeText(payload && payload.title);
  if (!title) {
    throw new Error("标题不能为空");
  }

  const slug = normalizePostSlug(payload && payload.slug, title);
  const summary = normalizeText(payload && payload.summary);
  const tags = String((payload && payload.tags) || "")
    .split(/[,，]/)
    .map((item) => normalizeText(item))
    .filter(Boolean);
  const categories = String((payload && payload.categories) || "")
    .split(/[,，]/)
    .map((item) => normalizeText(item))
    .filter(Boolean);
  const content = normalizeText(payload && payload.content, "这里先写这篇文章的正文。");

  const fileName = `${slug}.md`;
  const targetPath = path.join(postsDir, fileName);

  try {
    await fs.access(targetPath);
    throw new Error("同名文章已存在，请换一个 slug");
  } catch (error) {
    if (error && error.code !== "ENOENT") {
      throw error;
    }
  }

  const now = new Date();
  await fs.writeFile(
    targetPath,
    buildPostFileContent({
      title,
      date: now,
      summary,
      tags,
      categories,
      content
    })
  );

  return readBlogPost(slug);
};

const updateBlogPost = async (payload) => {
  await ensurePostsDir();
  const currentSlug = normalizePostSlug(payload && payload.currentSlug, payload && payload.currentSlug);
  if (!currentSlug) {
    throw new Error("缺少当前文章标识");
  }

  const currentFileName = `${currentSlug}.md`;
  const currentPath = path.join(postsDir, currentFileName);
  let existing;
  try {
    existing = await parsePostRecord(currentFileName);
  } catch (error) {
    if (error && error.code === "ENOENT") {
      throw new Error("未找到要修改的文章");
    }
    throw error;
  }

  const title = normalizeText(payload && payload.title, existing.title);
  if (!title) {
    throw new Error("标题不能为空");
  }

  const nextSlug = normalizePostSlug(payload && payload.slug, title);
  const summary = normalizeText(payload && payload.summary, existing.summary);
  const tags = String((payload && payload.tags) || existing.tags.join(", "))
    .split(/[,，]/)
    .map((item) => normalizeText(item))
    .filter(Boolean);
  const categories = String((payload && payload.categories) || existing.categories.join(", "))
    .split(/[,，]/)
    .map((item) => normalizeText(item))
    .filter(Boolean);
  const content = normalizeText(payload && payload.content, existing.content);
  const targetFileName = `${nextSlug}.md`;
  const targetPath = path.join(postsDir, targetFileName);

  if (targetFileName !== currentFileName) {
    try {
      await fs.access(targetPath);
      throw new Error("目标 slug 已存在，请换一个");
    } catch (error) {
      if (error && error.code !== "ENOENT") {
        throw error;
      }
    }
  }

  const date = new Date(existing.date);
  await fs.writeFile(
    targetPath,
    buildPostFileContent({
      title,
      date: Number.isNaN(date.getTime()) ? new Date() : date,
      summary,
      tags,
      categories,
      content
    })
  );

  if (targetFileName !== currentFileName) {
    await fs.rm(currentPath, { force: true });
  }

  return readBlogPost(nextSlug);
};

module.exports = {
  postsDir,
  readBlogPosts,
  readBlogPost,
  createBlogPost,
  updateBlogPost,
  normalizePostSlug
};
