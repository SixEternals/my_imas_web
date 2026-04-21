const path = require("node:path");
const readline = require("node:readline/promises");

const { stdin: input, stdout: output } = require("node:process");
const fs = require("node:fs/promises");
const {
  dataFile,
  uploadDir,
  readTimelineData,
  writeTimelineData,
  createTimelineItem
} = require("./timeline-data.cjs");

const rl = readline.createInterface({ input, output });

const ask = async (label, current) => {
  const suffix = current ? ` [${current}]` : "";
  const value = (await rl.question(`${label}${suffix}: `)).trim();
  return value || current || "";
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

const main = async () => {
  const timeline = await readTimelineData();

  output.write("当前时间线简介：\n");
  output.write(`- Eyebrow: ${timeline.intro.eyebrow}\n`);
  output.write(`- 标题: ${timeline.intro.title}\n`);
  output.write(`- 描述: ${timeline.intro.description}\n\n`);

  const editIntro = (await rl.question("是否先修改时间线简介？(y/N): ")).trim().toLowerCase();
  if (editIntro === "y") {
    timeline.intro.eyebrow = await ask("简介眉题", timeline.intro.eyebrow);
    timeline.intro.title = await ask("简介标题", timeline.intro.title);
    timeline.intro.description = await ask("简介说明", timeline.intro.description);
  }

  output.write("当前时间线槽位：\n");
  timeline.items.forEach((item, index) => {
    output.write(`${index + 1}. ${item.id} - ${item.title}\n`);
  });
  output.write("A. 新增一个节点\n");

  const slotAnswer = (await rl.question("选择要修改的槽位编号（或输入 A 新增）: ")).trim();
  let item;
  if (slotAnswer.toLowerCase() === "a") {
    item = createTimelineItem(timeline.items);
    timeline.items.push(item);
  } else {
    const slotIndex = Number(slotAnswer) - 1;
    item = timeline.items[slotIndex];
  }

  if (!item) {
    throw new Error("无效槽位编号");
  }

  item.label = await ask("阶段标签", item.label);
  item.title = await ask("标题", item.title);
  item.text = await ask("说明", item.text);
  item.caption = await ask("补充文字", item.caption);
  item.note = await ask("空槽位提示", item.note);

  const imagePath = (await rl.question("图片文件路径（留空则保持当前图片）: ")).trim();
  if (imagePath) {
    await fs.mkdir(uploadDir, { recursive: true });
    const ext = path.extname(imagePath) || ".png";
    const targetFile = `${item.id}${ext.toLowerCase()}`;
    await pruneSlotImages(item.id, targetFile);
    await fs.copyFile(imagePath, path.join(uploadDir, targetFile));
    item.image = `/uploads/timeline/${targetFile}`;
    item.imagePositionX = 50;
    item.imagePositionY = 50;
  }

  const removeAnswer = (await rl.question("是否删除当前图片？(y/N): ")).trim().toLowerCase();
  if (removeAnswer === "y") {
    item.image = "";
    item.imagePositionX = 50;
    item.imagePositionY = 50;
    await pruneSlotImages(item.id, "");
  }

  await writeTimelineData(timeline);

  output.write(`\n已更新 ${item.id}\n`);
  output.write(`数据文件：${dataFile}\n`);
  output.write(`图片目录：${uploadDir}\n`);
  output.write("下一步执行：npm run build 或 npm run server\n");
};

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => {
    rl.close();
  });
