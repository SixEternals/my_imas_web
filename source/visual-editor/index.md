---
title: Visual Editor Guide
layout: visual-editor
---

这是当前项目的第一版 GrapesJS 可视化编辑入口。

这一版的边界是：

- 目前先管理首页和关于页的自由区块
- 支持拖拽新增基础区块
- 支持把区块保存为受控 `sections` 数据
- 支持页面级切换和历史版本回滚
- 暂时不直接接管整个站点模板

当前数据文件：

- `source/_data/visual-sections.json`

推荐流程：

1. 在站点目录执行 `TIMELINE_STUDIO_HOST=0.0.0.0 npm run timeline:studio`
2. 另开终端执行 `npm run server -- --host 0.0.0.0 --port 4000`
3. 打开 `/visual-editor/`
4. 先选择要编辑的页面
5. 从左侧区块列表拖进画布
6. 修改内容
7. 在左侧“状态”面板点击 `保存可视化内容`
7. 需要时从版本列表回滚旧版本

说明：

- 当前版本是 GrapesJS + Hexo 的最小可用原型
- 保存后会写入 `source/_data/visual-sections.json`
- 首页和关于页会读取这份数据并按区块类型渲染
- 如果刚更新过项目代码，建议重启 `timeline:studio` 和 `server` 后再刷新浏览器
