# Zemanman 学习助手 · AI 版

学习通自动刷课 + 自定义 AI 答题油猴脚本（版本号以脚本元数据 @version 为准）。

## 安装 / 更新

浏览器打开下面地址，篡改猴会弹出安装 / 更新页面：

- 安装 / 更新（jsDelivr CDN）：https://cdn.jsdelivr.net/gh/ze1111/cx-userscript@main/cx-ai.user.js
- 更新元数据：https://cdn.jsdelivr.net/gh/ze1111/cx-userscript@main/cx-ai.meta.js

> 请从上面的 URL 安装/更新（自动更新检查才会生效）；不要直接改篡改猴编辑器里的脚本，否则会被标记为“本地修改”，自动更新会失效。

## 功能

- 刷章节：视频 / 文档 / 章节测试 / 直播
- 刷作业、刷考试（整卷预览 / 单题）
- 答题走你自己配置的 AI 接口（OpenAI 兼容），不接收费题库、不上传第三方
- 仅保留 4 项 AI 设置（接口地址 / API Key / 模型 / 思考程度）+ 视频倍速（默认 1x）
- 进度条实时同步、运行日志与答题页面左右并排

## 说明

- 更新地址不包含任何服务器 IP，由 GitHub 仓库 + jsDelivr CDN 提供。
- 发布新版本会递增 `@version`，篡改猴按「设置 → 脚本更新 → 检查间隔」（默认每天）发现更新并提示。