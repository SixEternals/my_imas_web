const express = require("express");
const multer = require("multer");
const fs = require("node:fs/promises");
const path = require("node:path");
const {
  dataFile,
  uploadDir,
  readTimelineData,
  writeTimelineData,
  createTimelineItem
} = require("./timeline-data.cjs");
const { readBlogPosts, readBlogPost, createBlogPost, updateBlogPost, postsDir } = require("./blog-data.cjs");
const {
  visualDataFile,
  visualUploadDir,
  visualBackupFile,
  getVisualPage,
  readVisualBackup,
  readVisualHistory,
  restoreVisualBackup,
  restoreVisualVersion,
  writeVisualContent,
  normalizePageId,
  listVisualPages
} = require("./visual-editor-data.cjs");

const app = express();
const host = process.env.TIMELINE_STUDIO_HOST || "127.0.0.1";
const port = Number(process.env.TIMELINE_STUDIO_PORT || "4311");

const rootDir = process.cwd();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }
});

const clampPosition = (value) => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return 50;
  }
  return Math.min(100, Math.max(0, numeric));
};

const normalizeExt = (fileName) => {
  const ext = path.extname(fileName || "").toLowerCase();
  if ([".png", ".jpg", ".jpeg", ".webp", ".gif"].includes(ext)) {
    return ext;
  }
  return ".png";
};

const pruneSlotImages = async (slotId, keepFileName) => {
  await fs.mkdir(uploadDir, { recursive: true });
  const files = await fs.readdir(uploadDir);
  await Promise.all(
    files
      .filter((name) => name.startsWith(`${slotId}.`) && name !== keepFileName)
      .map((name) => fs.rm(path.join(uploadDir, name), { force: true }))
  );
};

app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }
  next();
});

app.use(express.json({ limit: "2mb" }));
app.use("/uploads/timeline", express.static(uploadDir));
app.use("/uploads/visual", express.static(visualUploadDir));

app.get("/healthz", (req, res) => {
  res.json({
    ok: true,
    service: "timeline-studio",
    rootDir,
    dataFile,
    postsDir,
    visualDataFile,
    visualBackupFile,
    uploadDir
  });
});

app.get("/api/blog-posts", async (req, res) => {
  try {
    const items = await readBlogPosts();
    res.json({ ok: true, items });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.get("/api/blog-posts/item", async (req, res) => {
  try {
    const slug = String(req.query.slug || "").trim();
    const item = await readBlogPost(slug);
    res.json({ ok: true, item });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.post("/api/blog-posts/create", async (req, res) => {
  try {
    const item = await createBlogPost(req.body || {});
    const items = await readBlogPosts();
    res.json({ ok: true, item, items });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.post("/api/blog-posts/update", async (req, res) => {
  try {
    const item = await updateBlogPost(req.body || {});
    const items = await readBlogPosts();
    res.json({ ok: true, item, items });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.get("/api/visual-editor", async (req, res) => {
  try {
    const pageId = normalizePageId(req.query.page);
    const { page, pages } = await getVisualPage(pageId);
    res.json({ ok: true, pageId, content: page, pages });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.post("/api/visual-editor", async (req, res) => {
  try {
    const pageId = normalizePageId(req.query.page);
    const saved = await writeVisualContent(req.body || {}, pageId);
    res.json({ ok: true, pageId, content: saved.page, pages: saved.pages });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.get("/api/visual-editor/pages", async (req, res) => {
  try {
    const { pages } = await getVisualPage("home");
    res.json({ ok: true, items: pages });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.get("/api/visual-editor/history", async (req, res) => {
  try {
    const pageId = normalizePageId(req.query.page);
    const items = await readVisualHistory(pageId);
    res.json({ ok: true, pageId, items });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.get("/api/visual-editor/backup", async (req, res) => {
  try {
    const backup = await readVisualBackup();
    const pages = backup ? listVisualPages(backup) : [];
    res.json({ ok: true, backup, pages });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.post("/api/visual-editor/rollback", async (req, res) => {
  try {
    const pageId = normalizePageId(req.query.page);
    const versionId = String((req.body && req.body.versionId) || "").trim();
    const restored = versionId
      ? await restoreVisualVersion(pageId, versionId)
      : await restoreVisualBackup(pageId);
    res.json({ ok: true, pageId, content: restored.page, pages: restored.pages });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.post("/api/visual-editor/upload", upload.single("image"), async (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ ok: false, error: "缺少图片文件" });
      return;
    }

    await fs.mkdir(visualUploadDir, { recursive: true });
    const targetName = `visual-${Date.now()}${normalizeExt(req.file.originalname)}`;
    const targetPath = path.join(visualUploadDir, targetName);
    await fs.writeFile(targetPath, req.file.buffer);
    const stats = await fs.stat(targetPath);
    res.json({
      ok: true,
      file: {
        name: targetName,
        path: `/uploads/visual/${targetName}`,
        size: stats.size,
        updatedAt: stats.mtime.toISOString()
      }
    });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.get("/api/visual-editor/library", async (req, res) => {
  try {
    await fs.mkdir(visualUploadDir, { recursive: true });
    const files = await fs.readdir(visualUploadDir);
    const imageFiles = files.filter((name) => /\.(png|jpe?g|webp|gif)$/i.test(name)).sort((a, b) => b.localeCompare(a));
    const items = await Promise.all(
      imageFiles.map(async (name) => {
        const stats = await fs.stat(path.join(visualUploadDir, name));
        return {
          name,
          path: `/uploads/visual/${name}`,
          size: stats.size,
          updatedAt: stats.mtime.toISOString()
        };
      })
    );
    res.json({ ok: true, items });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.get("/api/timeline", async (req, res) => {
  const timeline = await readTimelineData();
  res.json({ ok: true, timeline });
});

app.post("/api/timeline/settings", async (req, res) => {
  try {
    const timeline = await readTimelineData();
    timeline.intro.eyebrow = String(req.body.eyebrow || timeline.intro.eyebrow || "").trim();
    timeline.intro.title = String(req.body.title || timeline.intro.title || "").trim();
    timeline.intro.description = String(req.body.description || timeline.intro.description || "").trim();
    const saved = await writeTimelineData(timeline);
    res.json({ ok: true, intro: saved.intro });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.post("/api/timeline/add", async (req, res) => {
  try {
    const timeline = await readTimelineData();
    const item = createTimelineItem(timeline.items);
    timeline.items.push(item);
    const saved = await writeTimelineData(timeline);
    res.json({ ok: true, item, timeline: saved });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.post("/api/timeline/reorder", async (req, res) => {
  try {
    const timeline = await readTimelineData();
    const itemIndex = timeline.items.findIndex((entry) => entry.id === req.body.id);
    if (itemIndex === -1) {
      res.status(404).json({ ok: false, error: "Unknown timeline slot id" });
      return;
    }

    const direction = String(req.body.direction || "").trim();
    const targetIndex = direction === "up" ? itemIndex - 1 : direction === "down" ? itemIndex + 1 : itemIndex;
    if (targetIndex < 0 || targetIndex >= timeline.items.length || targetIndex === itemIndex) {
      res.status(400).json({ ok: false, error: "节点已经在边界位置" });
      return;
    }

    const [item] = timeline.items.splice(itemIndex, 1);
    timeline.items.splice(targetIndex, 0, item);
    const saved = await writeTimelineData(timeline);
    res.json({ ok: true, itemId: item.id, timeline: saved });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.post("/api/timeline/delete", async (req, res) => {
  try {
    const timeline = await readTimelineData();
    if (timeline.items.length <= 1) {
      res.status(400).json({ ok: false, error: "至少保留一个时间轴节点" });
      return;
    }

    const itemIndex = timeline.items.findIndex((entry) => entry.id === req.body.id);
    if (itemIndex === -1) {
      res.status(404).json({ ok: false, error: "Unknown timeline slot id" });
      return;
    }

    const [removed] = timeline.items.splice(itemIndex, 1);
    await pruneSlotImages(removed.id, "");
    const saved = await writeTimelineData(timeline);
    res.json({ ok: true, removedId: removed.id, timeline: saved });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.post("/api/timeline/update", upload.single("image"), async (req, res) => {
  try {
    const timeline = await readTimelineData();
    const item = timeline.items.find((entry) => entry.id === req.body.id);
    if (!item) {
      res.status(404).json({ ok: false, error: "Unknown timeline slot id" });
      return;
    }

    item.label = String(req.body.label || item.label || "").trim();
    item.title = String(req.body.title || item.title || "").trim();
    item.text = String(req.body.text || item.text || "").trim();
    item.note = String(req.body.note || item.note || "").trim();
    item.caption = String(req.body.caption || item.caption || "").trim();
    item.imagePositionX = clampPosition(req.body.imagePositionX);
    item.imagePositionY = clampPosition(req.body.imagePositionY);

    const removeImage = String(req.body.removeImage || "") === "true";
    if (removeImage) {
      item.image = "";
      item.imagePositionX = 50;
      item.imagePositionY = 50;
      await pruneSlotImages(item.id, "");
    } else if (req.file) {
      await fs.mkdir(uploadDir, { recursive: true });
      const targetName = `${item.id}${normalizeExt(req.file.originalname)}`;
      await pruneSlotImages(item.id, targetName);
      await fs.writeFile(path.join(uploadDir, targetName), req.file.buffer);
      item.image = `/uploads/timeline/${targetName}`;
    }

    const saved = await writeTimelineData(timeline);
    res.json({ ok: true, item, timeline: saved });
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message });
  }
});

app.listen(port, host, () => {
  console.log(`[timeline-studio] listening on http://${host}:${port}`);
  console.log(`[timeline-studio] timeline data: ${dataFile}`);
  console.log(`[timeline-studio] upload dir: ${uploadDir}`);
});
