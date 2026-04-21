const fs = require("node:fs/promises");
const path = require("node:path");

const rootDir = process.cwd();
const dataFile = path.join(rootDir, "source/_data/timeline.json");
const uploadDir = path.join(rootDir, "source/uploads/timeline");

const DEFAULT_INTRO = {
  eyebrow: "Works Timeline",
  title: "沿一条线放入喜欢的图片",
  description:
    "把阶段、图片和想说的话排成一条清晰的作品轴，按自己的节奏继续往前走。"
};

const DEFAULT_ITEMS = [
  {
    id: "stage1",
    label: "Stage 01",
    title: "初见与自我介绍",
    text: "用一张最喜欢的图片作为开场，让访问者第一眼就知道你的作品气质。",
    image: "/uploads/timeline/stage1.jpg",
    note: "建议使用横向作品图或角色图。",
    caption: "这里可以写这一阶段最想保留的一句话。",
    imagePositionX: 50,
    imagePositionY: 50
  },
  {
    id: "stage2",
    label: "Stage 02",
    title: "作品精选",
    text: "沿着一条主线继续放图，适合放最能代表个人风格的作品。",
    image: "/uploads/timeline/stage2.png",
    note: "可以补上作品名、角色名或一句舞台感描述。",
    caption: "补充一句简短的舞台感描述，会比开发提示更自然。",
    imagePositionX: 50,
    imagePositionY: 50
  },
  {
    id: "stage3",
    label: "Stage 03",
    title: "成长记录",
    text: "可以补充阶段说明、标题或日期，让时间线形成递进感。",
    image: "",
    note: "适合放某个时间节点的代表图片。",
    caption: "",
    imagePositionX: 50,
    imagePositionY: 50
  },
  {
    id: "stage4",
    label: "Stage 04",
    title: "下一次更新预留",
    text: "留出后续扩展位，继续追加新图或换成新的主视觉。",
    image: "",
    note: "后续可继续用本地内容入口更新。",
    caption: "",
    imagePositionX: 50,
    imagePositionY: 50
  }
];

const clone = (value) => JSON.parse(JSON.stringify(value));

const clampPosition = (value) => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return 50;
  }
  return Math.min(100, Math.max(0, numeric));
};

const normalizeItem = (item, index) => {
  const id = String(item && item.id ? item.id : `stage${index + 1}`).trim() || `stage${index + 1}`;
  return {
    id,
    label: String(item && item.label ? item.label : `Stage ${String(index + 1).padStart(2, "0")}`).trim(),
    title: String(item && item.title ? item.title : `时间节点 ${index + 1}`).trim(),
    text: String(item && item.text ? item.text : "").trim(),
    image: String(item && item.image ? item.image : "").trim(),
    note: String(item && item.note ? item.note : "建议使用横向作品图或角色图。").trim(),
    caption: String(item && item.caption ? item.caption : "").trim(),
    imagePositionX: clampPosition(item && item.imagePositionX),
    imagePositionY: clampPosition(item && item.imagePositionY)
  };
};

const normalizeTimelineData = (raw) => {
  if (Array.isArray(raw)) {
    return {
      intro: clone(DEFAULT_INTRO),
      items: raw.map(normalizeItem)
    };
  }

  const intro = raw && typeof raw === "object" ? raw.intro || {} : {};
  const items = raw && typeof raw === "object" && Array.isArray(raw.items) ? raw.items : [];

  return {
    intro: {
      eyebrow: String(intro.eyebrow || DEFAULT_INTRO.eyebrow).trim(),
      title: String(intro.title || DEFAULT_INTRO.title).trim(),
      description: String(intro.description || DEFAULT_INTRO.description).trim()
    },
    items: (items.length ? items : clone(DEFAULT_ITEMS)).map(normalizeItem)
  };
};

const readTimelineData = async () => {
  const raw = await fs.readFile(dataFile, "utf8");
  return normalizeTimelineData(JSON.parse(raw));
};

const writeTimelineData = async (data) => {
  const normalized = normalizeTimelineData(data);
  await fs.writeFile(dataFile, `${JSON.stringify(normalized, null, 2)}\n`);
  return normalized;
};

const nextStageNumber = (items) => {
  const numbers = items
    .map((item) => Number(String(item.id || "").replace(/^stage/, "")))
    .filter((value) => Number.isFinite(value));
  return (numbers.length ? Math.max(...numbers) : 0) + 1;
};

const createTimelineItem = (items) => {
  const next = nextStageNumber(items);
  return normalizeItem(
    {
      id: `stage${next}`,
      label: `Stage ${String(next).padStart(2, "0")}`,
      title: `新增节点 ${next}`,
      text: "在这里填写新的时间线简介。",
      image: "",
      note: "可上传新图片，或先保留为空。",
      caption: "",
      imagePositionX: 50,
      imagePositionY: 50
    },
    items.length
  );
};

module.exports = {
  DEFAULT_INTRO,
  DEFAULT_ITEMS,
  dataFile,
  uploadDir,
  readTimelineData,
  writeTimelineData,
  createTimelineItem,
  normalizeTimelineData
};
