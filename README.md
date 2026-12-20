# Zemanman 学习助手 · AI 版

学习通自动刷课 + 自定义 AI 答题油猴脚本。更新完全走 GitHub Releases，**不包含任何自有服务器 IP**。

## 安装 / 更新

推荐方式：打开篡改猴（Tampermonkey）面板 → **实用工具 → 从 URL 安装**，粘贴下面地址后点安装：

```
https://github.com/ze1111/cx-userscript/releases/latest/download/cx-ai.user.js
```

也可以打开 [最新发布页](https://github.com/ze1111/cx-userscript/releases/latest) 下载 `cx-ai.user.js` 后拖进浏览器安装。

- 更新元数据：`https://github.com/ze1111/cx-userscript/releases/latest/download/cx-ai.meta.js`
- 更新方式：篡改猴按「设置 → 脚本更新 → 检查间隔」（默认每天）检查 `releases/latest/download/cx-ai.meta.js`，发现版本号变大就会提示更新；也可以手动在「实用工具 → 检查用户脚本的更新」触发。
- ⚠ 从 **URL 安装** 后不要直接在篡改猴编辑器里改脚本，否则会被标记为“本地修改”，自动更新会失效。

## 功能

- 刷章节：视频 / 文档 / 章节测试 / 直播；刷作业、刷考试（整卷预览 / 单题）
- 答题走你自己配置的 AI 接口（OpenAI 兼容），不接收费题库、不上传第三方
- 仅保留 4 项 AI 设置（接口地址 / API Key / 模型 / 思考程度）+ 视频倍速（默认 1x）
- 进度条实时同步（已完成章节 + 当前任务进度）；运行日志与答题页面左右并排

## 发布新版本

在本地 `cx-userscript` 目录改完 `cx-ai.user.js` 后，双击 `发布更新.bat`：
自动 `@version` +1、生成 `cx-ai.meta.js`、git push、创建 GitHub Release 并上传
`cx-ai.user.js` / `cx-ai.meta.js`，最后从公网校验 `releases/latest/download/...`。
