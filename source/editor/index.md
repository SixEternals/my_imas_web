---
title: Timeline Editor Guide
layout: editor
---

这是当前项目的本地网页内容入口说明页。

当前时间线简介、节点列表和图片都采用 `source/_data/timeline.json` 驱动，图片文件建议放在 `source/uploads/timeline/`。

推荐流程：

1. 在站点目录执行 `npm run timeline:studio`
2. 另开终端执行 `npm run server`
3. 打开 `/editor/` 页面后，先修改时间线简介
4. 再按需要新增或删除节点、调整图片、补充文字，并拖动预览图设置展示范围
5. 保存后执行 `npm run build` 或继续用 `npm run server` 预览

备用流程：

1. 执行 `npm run timeline:edit`
2. 用命令行修改简介，或逐槽位修改标题、说明和图片路径

说明：

- 当前版本支持本地内容管理和本地网页式导入，不承诺部署后网页真上传。
- 当前版本支持自定义时间轴上的简介、图片、补充文字、展示位置，以及节点数量。
- 如果你只是想手动改，也可以直接编辑 `source/_data/timeline.json`。
