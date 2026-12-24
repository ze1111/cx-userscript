// ==UserScript==
// @name         Zemanman 学习助手 · AI 版
// @name:en      Zemanman Study Assistant (AI Edition)
// @namespace    zemanman-local
// @version      4.1.16
// @description  学习通自动刷课 + AI 答题。只使用你自己配置的 AI 接口，不接任何收费题库、不向第三方回传数据。AI 自定义仅 4 项：接口地址、API Key、模型、思考程度；视频倍速默认 1x 可调。
// @author       local
// @license      MIT
// @run-at       document-end
// @match        *://*/*
// @grant        unsafeWindow
// @grant        GM_xmlhttpRequest
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_addStyle
// @connect      *
// @storageName  zemanman-ai
// @updateURL    https://github.com/ze1111/cx-userscript/releases/latest/download/cx-ai.meta.js
// @downloadURL  https://github.com/ze1111/cx-userscript/releases/latest/download/cx-ai.user.js
// ==/UserScript==
// ============================================================================
// Zemanman 学习助手 · AI 版（v4.1）
// 基于「超星学习通九九助手 v3.0.5」的成熟刷课/答题流程改造：
//   1. 去掉全部收费题库、Token、充值、第三方更新检查、第三方答案回传逻辑；
//   2. 答题改为直接调用你自己配置的 AI 接口（OpenAI 兼容 Chat Completions）；
//   3. AI 设置只保留 4 项：接口地址 / API Key / 模型 / 思考程度；另加一个视频倍速（默认 1x）；
//      视频、文档、章节测试、作业、考试全部自动处理，不再提供多余开关。
//   4. v4.1：进度条按「已完成章节 + 当前任务」实时同步（视频按实际上报进度、章节测试按题目进度），
//      运行日志与答题页面左右并排显示，视频倍速可自选（默认 1x），已完成时剩余任务点归 0。
//   5. 自动更新（v4.1.4 起）：@updateURL/@downloadURL 走 GitHub Releases 的 latest 地址（不暴露任何服务器 IP）：
//      https://github.com/ze1111/cx-userscript/releases/latest/download/cx-ai.meta.js
//      https://github.com/ze1111/cx-userscript/releases/latest/download/cx-ai.user.js
//      必须“从 URL 安装”（修改版可在篡改猴 → 实用工具 → 从 URL 安装，粘贴上面的 user.js 地址）。
//      若在篡改猴编辑器里手动粘贴/修改，篡改猴会标记“本地修改（user_modified）”并跳过自动更新检查。
//      发布新版本见 README 第 2.2 节。
//   6. v4.1.8：新增新版作业页（mooc2/work/dowork）自动作答，支持单选 / 多选 /
//      判断 / 填空 / 简答（UEditor）；新版作业列表页不再强制切回旧版，点开作业即可自动填答案。
//      另有 Edge / Chrome 扩展版（源码 ../cx-extension/，发布包 cx-extension.zip）。
//   7. v4.1.9 ~ v4.1.13（本地测试版，未发布）：视频任务状态解析容错（非 JSON 时输出 HTTP/返回片段）、
//      缺少 property/objectid 时明确提示、循环错误日志带具体异常信息；扩展版同源请求改走页面 XHR；
//      视频进度只统计未完成的任务点附件（不再把非任务点附件算进去）；已完成（isPassed）的任务点直接跳过不再重刷；
//      刷章节控制台页面首次渲染立即注入 CSS（消除未样式化白屏闪烁）；视频进度条每 10 秒平滑推进
//      （按上次真实上报值 + 已过时间估算，下一次上报后校准）；总进度 + 当前任务双进度条；日志改浅色背景；
//      日志格式对齐原版（开始查询任务 / 开始查询任务引擎 / 共有N个任务点 / 开始刷视频 / 视频已观看X分钟）；
//      任务引擎默认开启（查询超时 5 秒）。
//
// ⚠ 安装/更新注意：
//   旧的 v3.2 / v3.3 脚本元数据里残留了占位域名的 updateURL/downloadURL，会被篡改猴默认黑名单命中
//   （显示“此脚本已被列入黑名单！”并且完全不注入）；v4 全新安装前请先删除那些旧脚本。
//   本文件的更新地址是 GitHub Releases（仓库 ze1111/cx-userscript），不属于黑名单域名。
//
// ⚠ 首次调用 AI 时，篡改猴会弹出「一个用户脚本试图访问跨源资源」，
//   请选择「总是允许」/「总是允许所有域名」，否则 AI 请求会被拦截。
//
// ⚠ 请只保留一个同类脚本（本脚本和九九助手不要同时启用），否则会冲突。
// ============================================================================
!!(async function () {
    const
        //---------------------------------------------------------------------------
        是否启用后台服务器 = '0',//改为1则启用后台服务器，请先学习使用方法：https://bbs.tampermonkey.net.cn/thread-5249-1-1.html
        //Change 1/0 to enable background program,Please learn how to use it：https://bbs.tampermonkey.net.cn/thread-5249-1-1.html
        服务器地址 = '127.0.0.1',//用于对接后台服务器，不懂不要修改
        //Do not change this if you don't know how it works
        端口 = '6503';         //后台服务器端口，不懂不要修改
    //Do not change this if you don't know how it works
    //---------------------------------------------------------------------------
    // 音频文件的base64，是一段静音音频，在后台播放可以防止页面休眠
    const audiofile = 'data:audio/ogg;base64,T2dnUwACAAAAAAAAAABwRPFFAAAAAGFtEqwBHgF2b3JiaXMAAAAAAUAfAAAAAAAAUHgAAAAAAACZAU9nZ1MAAAAAAAAAAAAAcETxRQEAAAA7J4IBDP8F////////////tQN2b3JiaXMvAAAAWGlwaC5PcmcgbGliVm9yYmlzIEkgMjAxNDAxMjIgKFR1cnBha8OkcsOkamlpbikGAAAAJQAAAEVOQ09ERVI9U291bmQgU3R1ZGlvLCBsaWJWb3JiaXMgMS4zLjEbAAAAQUxCVU0gQVJUSVNUPUFkdmVudHVyZSBMYW5kFAAAAEFMQlVNPUFkdmVudHVyZSBMYW5kIQAAAEVOQ09ESU5HIEFQUExJQ0FUSU9OPVNvdW5kIFN0dWRpbxUAAABBUlRJU1Q9QWR2ZW50dXJlIExhbmQjAAAAVElUTEU9RW1wdHkgTG9vcCBGb3IgSlMgUGVyZm9ybWFuY2UBBXZvcmJpcxJCQ1YBAAABAAxSFCElGVNKYwiVUlIpBR1jUFtHHWPUOUYhZBBTiEkZpXtPKpVYSsgRUlgpRR1TTFNJlVKWKUUdYxRTSCFT1jFloXMUS4ZJCSVsTa50FkvomWOWMUYdY85aSp1j1jFFHWNSUkmhcxg6ZiVkFDpGxehifDA6laJCKL7H3lLpLYWKW4q91xpT6y2EGEtpwQhhc+211dxKasUYY4wxxsXiUyiC0JBVAAABAABABAFCQ1YBAAoAAMJQDEVRgNCQVQBABgCAABRFcRTHcRxHkiTLAkJDVgEAQAAAAgAAKI7hKJIjSZJkWZZlWZameZaouaov+64u667t6roOhIasBADIAAAYhiGH3knMkFOQSSYpVcw5CKH1DjnlFGTSUsaYYoxRzpBTDDEFMYbQKYUQ1E45pQwiCENInWTOIEs96OBi5zgQGrIiAIgCAACMQYwhxpBzDEoGIXKOScggRM45KZ2UTEoorbSWSQktldYi55yUTkompbQWUsuklNZCKwUAAAQ4AAAEWAiFhqwIAKIAABCDkFJIKcSUYk4xh5RSjinHkFLMOcWYcowx6CBUzDHIHIRIKcUYc0455iBkDCrmHIQMMgEAAAEOAAABFkKhISsCgDgBAIMkaZqlaaJoaZooeqaoqqIoqqrleabpmaaqeqKpqqaquq6pqq5seZ5peqaoqp4pqqqpqq5rqqrriqpqy6ar2rbpqrbsyrJuu7Ks256qyrapurJuqq5tu7Js664s27rkearqmabreqbpuqrr2rLqurLtmabriqor26bryrLryratyrKua6bpuqKr2q6purLtyq5tu7Ks+6br6rbqyrquyrLu27au+7KtC7vourauyq6uq7Ks67It67Zs20LJ81TVM03X9UzTdVXXtW3VdW1bM03XNV1XlkXVdWXVlXVddWVb90zTdU1XlWXTVWVZlWXddmVXl0XXtW1Vln1ddWVfl23d92VZ133TdXVblWXbV2VZ92Vd94VZt33dU1VbN11X103X1X1b131htm3fF11X11XZ1oVVlnXf1n1lmHWdMLqurqu27OuqLOu+ruvGMOu6MKy6bfyurQvDq+vGseu+rty+j2rbvvDqtjG8um4cu7Abv+37xrGpqm2brqvrpivrumzrvm/runGMrqvrqiz7uurKvm/ruvDrvi8Mo+vquirLurDasq/Lui4Mu64bw2rbwu7aunDMsi4Mt+8rx68LQ9W2heHVdaOr28ZvC8PSN3a+AACAAQcAgAATykChISsCgDgBAAYhCBVjECrGIIQQUgohpFQxBiFjDkrGHJQQSkkhlNIqxiBkjknIHJMQSmiplNBKKKWlUEpLoZTWUmotptRaDKG0FEpprZTSWmopttRSbBVjEDLnpGSOSSiltFZKaSlzTErGoKQOQiqlpNJKSa1lzknJoKPSOUippNJSSam1UEproZTWSkqxpdJKba3FGkppLaTSWkmptdRSba21WiPGIGSMQcmck1JKSamU0lrmnJQOOiqZg5JKKamVklKsmJPSQSglg4xKSaW1kkoroZTWSkqxhVJaa63VmFJLNZSSWkmpxVBKa621GlMrNYVQUgultBZKaa21VmtqLbZQQmuhpBZLKjG1FmNtrcUYSmmtpBJbKanFFluNrbVYU0s1lpJibK3V2EotOdZaa0ot1tJSjK21mFtMucVYaw0ltBZKaa2U0lpKrcXWWq2hlNZKKrGVklpsrdXYWow1lNJiKSm1kEpsrbVYW2w1ppZibLHVWFKLMcZYc0u11ZRai621WEsrNcYYa2415VIAAMCAAwBAgAlloNCQlQBAFAAAYAxjjEFoFHLMOSmNUs45JyVzDkIIKWXOQQghpc45CKW01DkHoZSUQikppRRbKCWl1losAACgwAEAIMAGTYnFAQoNWQkARAEAIMYoxRiExiClGIPQGKMUYxAqpRhzDkKlFGPOQcgYc85BKRljzkEnJYQQQimlhBBCKKWUAgAAChwAAAJs0JRYHKDQkBUBQBQAAGAMYgwxhiB0UjopEYRMSielkRJaCylllkqKJcbMWomtxNhICa2F1jJrJcbSYkatxFhiKgAA7MABAOzAQig0ZCUAkAcAQBijFGPOOWcQYsw5CCE0CDHmHIQQKsaccw5CCBVjzjkHIYTOOecghBBC55xzEEIIoYMQQgillNJBCCGEUkrpIIQQQimldBBCCKGUUgoAACpwAAAIsFFkc4KRoEJDVgIAeQAAgDFKOSclpUYpxiCkFFujFGMQUmqtYgxCSq3FWDEGIaXWYuwgpNRajLV2EFJqLcZaQ0qtxVhrziGl1mKsNdfUWoy15tx7ai3GWnPOuQAA3AUHALADG0U2JxgJKjRkJQCQBwBAIKQUY4w5h5RijDHnnENKMcaYc84pxhhzzjnnFGOMOeecc4wx55xzzjnGmHPOOeecc84556CDkDnnnHPQQeicc845CCF0zjnnHIQQCgAAKnAAAAiwUWRzgpGgQkNWAgDhAACAMZRSSimllFJKqKOUUkoppZRSAiGllFJKKaWUUkoppZRSSimllFJKKaWUUkoppZRSSimllFJKKaWUUkoppZRSSimllFJKKaWUUkoppZRSSimllFJKKaWUUkoppZRSSimllFJKKaWUUkoppZRSSimllFJKKaWUUkoppZRSSimVUkoppZRSSimllFJKKaUAIN8KBwD/BxtnWEk6KxwNLjRkJQAQDgAAGMMYhIw5JyWlhjEIpXROSkklNYxBKKVzElJKKYPQWmqlpNJSShmElGILIZWUWgqltFZrKam1lFIoKcUaS0qppdYy5ySkklpLrbaYOQelpNZaaq3FEEJKsbXWUmuxdVJSSa211lptLaSUWmstxtZibCWlllprqcXWWkyptRZbSy3G1mJLrcXYYosxxhoLAOBucACASLBxhpWks8LR4EJDVgIAIQEABDJKOeecgxBCCCFSijHnoIMQQgghREox5pyDEEIIIYSMMecghBBCCKGUkDHmHIQQQgghhFI65yCEUEoJpZRSSucchBBCCKWUUkoJIYQQQiillFJKKSGEEEoppZRSSiklhBBCKKWUUkoppYQQQiillFJKKaWUEEIopZRSSimllBJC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'
    // ==================== AI 配置 / 请求（仅这 4 项可自定义） ====================
    // 说明：这里只暴露「接口地址 / API Key / 模型 / 思考程度」四项设置，
    // 协议固定使用 OpenAI 兼容的 Chat Completions；其余参数都使用固定默认值。
    const AI_DEFAULTS = {
        baseUrl: 'https://api.deepseek.com',
        apiKey: '',
        model: 'deepseek-flash',
        effort: 'auto'
    };
    const AI_EFFORT_LABELS = { low: '低 low', medium: '中 medium', high: '高 high', max: '最高 max' };

    function aiEsc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
    }
    function aiGetCfg() {
        try {
            const c = GM_getValue('aiCfg', {}) || {};
            return Object.assign({}, AI_DEFAULTS, c);
        } catch (e) {
            return Object.assign({}, AI_DEFAULTS);
        }
    }
    function aiSetCfg(patch) {
        const c = Object.assign(aiGetCfg(), patch || {});
        try { GM_setValue('aiCfg', c); } catch (e) { }
        return c;
    }
    function aiLog(msg, color) {
        try {
            if ($w.logs && typeof $w.logs.addLog === 'function') $w.logs.addLog(aiEsc(msg), color || 'black');
            else console.log('[ZM-AI] ' + msg);
        } catch (e) {
            try { console.log('[ZM-AI] ' + msg); } catch (e2) { }
        }
    }
    // 支持只填 base（如 https://api.deepseek.com 或 .../v1），也支持直接填完整的 .../chat/completions
    function aiUrls(cfg) {
        let b = String((cfg && cfg.baseUrl) || '').trim().replace(/\/+$/, '');
        if (!b) b = AI_DEFAULTS.baseUrl;
        let chat, models;
        if (/\/chat\/completions$/i.test(b)) {
            chat = b;
            models = b.replace(/\/chat\/completions$/i, '/models');
        } else {
            chat = b + '/chat/completions';
            models = b + '/models';
        }
        return { chat: chat, models: models };
    }
    function aiHeaders(cfg) {
        const h = { 'Content-Type': 'application/json' };
        if (cfg && cfg.apiKey) h['Authorization'] = 'Bearer ' + String(cfg.apiKey).trim();
        return h;
    }
    function aiHttp(opt) {
        return new Promise((resolve, reject) => {
            try {
                GM_xmlhttpRequest(Object.assign({
                    timeout: opt.timeout || 45000,
                    onload: (res) => resolve(res),
                    onerror: () => reject(new Error('网络请求失败（检查接口地址 / 网络 / 代理）')),
                    ontimeout: () => reject(new Error('请求超时')),
                    onabort: () => reject(new Error('请求被中止'))
                }, opt));
            } catch (e) { reject(e); }
        });
    }
    function aiTryJson(text) {
        try { return JSON.parse(text); } catch (e) { return null; }
    }
    function aiHttpText(res) {
        return String((res && res.responseText) || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 260);
    }
    function aiExtractText(j) {
        const ch = j && j.choices && j.choices[0];
        let c = ch && ch.message && ch.message.content;
        if (Array.isArray(c)) c = c.map((x) => (typeof x === 'string' ? x : (x && (x.text || x.content)) || '')).join('');
        c = String(c == null ? '' : c).trim();
        if (c) return c;
        // 兼容：部分思考模型把最终结果只放在 reasoning_content 里
        const rc = ch && ch.message && ch.message.reasoning_content;
        if (rc) {
            const t = String(rc);
            let m = t.match(/\{[\s\S]*?"answer"[\s\S]*?\}/);
            if (m) return m[0];
            m = t.match(/(?:最终答案|答案|answer)\s*(?:为|是)?\s*[:：]?\s*([A-H](?:\s*[,，、]?\s*[A-H])*|对|错|正确|错误)/i);
            if (m) return '{"answer":["' + m[1].replace(/[\s,，、]/g, '') + '"]}';
        }
        return '';
    }
    function aiNormalizeObj(obj) {
        if (Array.isArray(obj)) return { answer: obj };
        if (obj && typeof obj === 'object') {
            if (obj.answer === undefined) {
                for (const k of ['answers', 'result', 'correct', 'value']) {
                    if (obj[k] !== undefined) { obj.answer = obj[k]; break; }
                }
            }
            return obj;
        }
        return null;
    }
    function aiParseJSON(text) {
        let s = String(text == null ? '' : text).trim();
        s = s.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
        let obj = aiTryJson(s);
        if (obj !== null && typeof obj === 'object') return aiNormalizeObj(obj);
        const m = s.match(/\{[\s\S]*\}/);
        if (m) {
            obj = aiTryJson(m[0]);
            if (obj !== null && typeof obj === 'object') return aiNormalizeObj(obj);
        }
        // 有些模型会返回单个 JSON 数组，例如 ["A","C"]
        const arr = s.match(/\[[\s\S]*\]/);
        if (arr) {
            obj = aiTryJson(arr[0]);
            if (Array.isArray(obj)) return { answer: obj };
        }
        return null;
    }
    function aiFallbackObj(q, text) {
        const s = String(text == null ? '' : text).trim();
        if (!s) return { answer: [] };
        if (q.type === 2) {
            const arr = s.split(/\r?\n+/)
                .map((x) => x.replace(/^\s*(?:\d+[.、)]|[-*])\s*/, '').replace(/^["'“”]|["'“”]$/g, '').trim())
                .filter(Boolean);
            if (arr.length) return { answer: arr };
        }
        if (q.type === 3) {
            const pd = panDuan(s);
            if (pd) return { answer: [pd === 'w' ? '错' : '对'] };
        }
        return { answer: [s] };
    }
    // 从 AI 返回的一段文本里尽量解析出选项字母（A/B/C…）
    function aiLetters(s) {
        s = String(s == null ? '' : s).trim().replace(/[Ａ-Ｚａ-ｚ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
        if (!s) return '';
        let m = s.match(/^(?:答案|选项|选择|正确选项)?\s*(?:为|是)?\s*[:：]?\s*[（(【\[]?\s*([A-Za-z])\s*[）)】\]]?\s*(?:[.、,，:：;；]|$)/);
        if (m) return m[1].toUpperCase();
        m = s.match(/(?:答案|选项|选择|选)\s*(?:为|是)?\s*[:：]?\s*[（(【\[]?\s*([A-Za-z])\s*[）)】\]]?/);
        if (m) return m[1].toUpperCase();
        if (/^[A-Ha-h]{1,8}$/.test(s.replace(/[\s,，、]/g, ''))) return s.replace(/[\s,，、]/g, '').toUpperCase();
        const all = s.match(/(?:^|[^A-Za-z])([A-Ha-h])(?![A-Za-z])/g);
        if (all) return all.map((x) => x.replace(/[^A-Ha-h]/g, '')).join('').toUpperCase();
        return '';
    }
    function aiMapAnswer(q, obj) {
        const opts = (q.options || []).map((x) => String(x == null ? '' : x));
        const arr = Array.isArray(obj && obj.answer)
            ? obj.answer.map((x) => String(x == null ? '' : x))
            : (obj && obj.answer != null ? [String(obj.answer)] : []);
        const strip = (s) => String(s == null ? '' : s).replace(/#!#/g, ' ').replace(/\s+/g, ' ').trim();
        const idxOf = (ch) => ch.charCodeAt(0) - 65;
        const matchText = (x) => {
            const t = strip(x);
            if (!t) return '';
            const t2 = t.replace(/\s+/g, '');
            let hit = opts.find((o) => strip(o) === t);
            if (hit === undefined) hit = opts.find((o) => strip(o).replace(/\s+/g, '') === t2);
            if (hit === undefined) hit = opts.find((o) => { const oo = strip(o); return oo && (oo.includes(t) || t.includes(oo)); });
            return hit === undefined ? '' : hit;
        };
        // 填空题：按空位顺序返回，用 #!# 连接（原脚本使用的分隔符）
        if (q.type === 2) {
            let a = arr.map(strip).filter((x) => x !== '');
            const n = Number(q.answernum) || 0;
            if (n > 0) {
                if (a.length < n) a = a.concat(Array(n - a.length).fill(''));
                a = a.slice(0, n);
            }
            return a.join('#!#');
        }
        // 判断题：统一返回「对 / 错」
        if (q.type === 3) {
            const joined = arr.join(' ');
            let pd = panDuan(joined);
            if (!pd) pd = panDuan(String(q.tm || ''));
            return pd === 'w' ? '错' : '对';
        }
        // 简答 / 名词解释 / 论述 / 计算：直接返回文本（保留换行，不映射选项）
        if (q.type >= 4) {
            return arr.map((x) => String(x == null ? '' : x).trim()).filter((x) => x !== '').join('\n');
        }
        // 单选 / 多选：映射回选项原文
        const picked = [];
        for (const x of arr) {
            const xs = strip(x);
            if (!xs) continue;
            // 少数模型会直接返回序号（1/2/3...），按顺序映射回选项
            if (/^[1-9](?:\s*[,，、/]\s*[1-9])*$/.test(xs)) {
                xs.split(/[^1-9]/).forEach((n) => {
                    const i = Number(n) - 1;
                    if (i >= 0 && i < opts.length && picked.indexOf(opts[i]) < 0) picked.push(opts[i]);
                });
                if (q.type === 0 && picked.length) break;
                if (picked.length) continue;
            }
            const letters = aiLetters(xs);
            if (letters) {
                for (const ch of letters) {
                    const i = idxOf(ch);
                    if (i >= 0 && i < opts.length && opts[i] !== undefined && picked.indexOf(opts[i]) < 0) picked.push(opts[i]);
                }
                if (q.type === 0 && picked.length) break;
                if (picked.length) continue;
            }
            const hit = matchText(xs);
            if (hit && picked.indexOf(hit) < 0) picked.push(hit);
            if (q.type === 0 && picked.length) break;
        }
        if (q.type === 1) {
            // 多选题：用 # 连接选项原文（原脚本按 # 拆分）
            return picked.join('#');
        }
        return picked[0] || '';
    }
    function aiPrompt(q, retry) {
        const typeNames = { 0: '单选题', 1: '多选题', 2: '填空题', 3: '判断题', 4: '简答题', 5: '名词解释', 6: '论述题', 7: '计算题' };
        const tn = typeNames[q.type] || (q.type >= 4 ? '简答题' : '单选题');
        const lines = [];
        if (q.cname) lines.push('课程：' + q.cname);
        lines.push('题型：' + tn);
        lines.push('题目：' + q.tm);
        if (q.options && q.options.length) {
            lines.push('选项：');
            q.options.forEach((o, i) => lines.push(String.fromCharCode(65 + i) + '. ' + o));
        }
        if (q.type === 2) {
            const n = Number(q.answernum) || 0;
            lines.push('本题共 ' + (n > 0 ? n : '若干') + ' 个空，请按空位顺序给出答案。');
        }
        let fmt;
        if (q.type === 0) fmt = '单选题：answer 只放 1 个选项字母，例如 {"answer":["A"]}';
        else if (q.type === 1) fmt = '多选题：answer 放全部正确选项字母，例如 {"answer":["A","C"]}';
        else if (q.type === 3) fmt = '判断题：answer 只放 "对" 或 "错"，例如 {"answer":["对"]}';
        else if (q.type >= 4) fmt = '简答/计算题：answer 放完整解答文本（可多行），例如 {"answer":["..."]}';
        else fmt = '填空题：answer 按空位顺序放答案文本，例如 {"answer":["答案1","答案2"]}';
        return '你是严谨的课程答题助手。请认真分析题目，给出最可能的正确答案。' +
            (retry ? '\n注意：上一次输出无法解析，这次必须只输出一个合法 JSON 对象，不要任何解释、不要 markdown 代码块。' : '') +
            '\n\n' + lines.join('\n') + '\n\n只输出一个 JSON 对象，格式：\n{"answer":[...]}\n' + fmt;
    }
    // 发起一次最小聊天请求（用于没有 /models 的兼容接口做连通测试）
    async function aiListModels() {
        const cfg = aiGetCfg();
        const u = aiUrls(cfg);
        const res = await aiHttp({ method: 'GET', url: u.models, headers: aiHeaders(cfg), timeout: 20000 });
        const j = aiTryJson(res.responseText);
        if (res.status < 200 || res.status >= 300 || !j || !Array.isArray(j.data)) {
            const err = new Error('HTTP ' + res.status + (aiHttpText(res) ? ' · ' + aiHttpText(res) : ''));
            err.status = res.status;
            throw err;
        }
        return j.data.map((m) => ({
            id: String((m && (m.id || m.model)) || ''),
            name: String((m && m.name) || (m && m.id) || ''),
            levels: (m && m.effort && Array.isArray(m.effort.supported_levels)) ? m.effort.supported_levels.map(String) : [],
            defaultLevel: (m && m.effort && m.effort.default_level) ? String(m.effort.default_level) : ''
        })).filter((m) => m.id);
    }
    async function aiTest() {
        const cfg = aiGetCfg();
        if (!cfg.apiKey) return { ok: false, error: '请先填写 API Key' };
        if (!cfg.model) return { ok: false, error: '请先填写模型名' };
        try {
            const models = await aiListModels();
            return { ok: true, models: models, via: 'models' };
        } catch (e) {
            const st = e && e.status;
            if (st === 401 || st === 403) return { ok: false, error: e.message };
            // 有些兼容接口没有 /models，用一条极小的对话请求验证
            try {
                const u = aiUrls(cfg);
                const res = await aiHttp({
                    method: 'POST', url: u.chat, headers: aiHeaders(cfg),
                    data: JSON.stringify({ model: cfg.model, messages: [{ role: 'user', content: '只回复两个字：收到' }], max_tokens: 16 }),
                    timeout: 30000
                });
                const j = aiTryJson(res.responseText);
                if (res.status >= 200 && res.status < 300 && j) {
                    const t = aiExtractText(j) || '';
                    return { ok: true, models: [], via: 'chat', reply: t.slice(0, 40) };
                }
                return { ok: false, error: 'HTTP ' + res.status + (aiHttpText(res) ? ' · ' + aiHttpText(res) : '') };
            } catch (e2) {
                return { ok: false, error: (e2 && e2.message) || String(e2) };
            }
        }
    }
    async function aiChat(messages) {
        const cfg = aiGetCfg();
        if (!cfg.apiKey) throw new Error('未填写 API Key（请点开 AI 设置填写）');
        if (!cfg.model) throw new Error('未填写模型名');
        const u = aiUrls(cfg);
        const body = { model: cfg.model, messages: messages };
        // DeepSeek 专属的 thinking 开关只在 DeepSeek 接口上发送；其它 OpenAI 兼容服务只发标准 reasoning_effort，避免被严格网关拒收
        const isDeepSeek = /deepseek/i.test(String(cfg.baseUrl || '') + ' ' + String(cfg.model || ''));
        if (cfg.effort === 'none') {
            if (isDeepSeek) {
                body.thinking = { type: 'disabled' };
                body.reasoning_effort = 'none';
            }
            body.temperature = 0;
        } else if (cfg.effort && cfg.effort !== 'auto') {
            if (isDeepSeek) body.thinking = { type: 'enabled' };
            body.reasoning_effort = cfg.effort;
        }
        let lastErr = '';
        let downgraded = false;
        for (let attempt = 0; attempt < 2; attempt++) {
            let res;
            try {
                res = await aiHttp({ method: 'POST', url: u.chat, headers: aiHeaders(cfg), data: JSON.stringify(body), timeout: 120000 });
            } catch (e) {
                lastErr = (e && e.message) || String(e);
                await sleep(1200);
                continue;
            }
            const j = aiTryJson(res.responseText);
            if (res.status < 200 || res.status >= 300 || !j) {
                lastErr = 'HTTP ' + res.status + (aiHttpText(res) ? ' · ' + aiHttpText(res) : '');
                if (res.status >= 400 && res.status < 500 && res.status !== 429) break;
                await sleep(1200);
                continue;
            }
            if (j.error) {
                lastErr = '接口返回错误：' + String((j.error && j.error.message) || JSON.stringify(j.error)).slice(0, 200);
                break;
            }
            const text = aiExtractText(j);
            if (text) return text;
            // 内容为空：可能是思考过长把输出额度用完了，第二次尝试关闭思考
            lastErr = '模型只输出了思考过程，没有给出最终答案';
            if (!downgraded && cfg.effort !== 'none') {
                downgraded = true;
                if (isDeepSeek) {
                    body.thinking = { type: 'disabled' };
                    body.reasoning_effort = 'none';
                } else {
                    delete body.reasoning_effort;
                }
                body.temperature = 0;
            }
            await sleep(700);
        }
        throw new Error(lastErr || 'AI 请求失败');
    }
    // 原脚本的「题库查询」接口替换为本地 AI 查询。
    // 入参 data.data 形如：tm=...&type=0/1/2/3&answernum=...&options=[...]
    async function aiAnswerQuery(data) {
        const startAt = Date.now();
        try {
            const sp = new URLSearchParams(typeof data.data === 'string' ? data.data : '');
            let options = [];
            try { options = JSON.parse(sp.get('options') || '[]'); } catch (e) { options = []; }
            if (!Array.isArray(options)) options = [];
            const q = {
                tm: String(sp.get('tm') || '').trim(),
                type: Number(sp.get('type')),
                options: options.map((x) => String(x == null ? '' : x)),
                answernum: Number(sp.get('answernum') || 0),
                cname: String(sp.get('coursename') || '')
            };
            if (!q.tm) return { code: 0, msg: '题目为空', left: 9999 };
            if (isNaN(q.type)) q.type = 0;
            const cfg = aiGetCfg();
            if (!cfg.apiKey) {
                aiLog('未填写 API Key，无法调用 AI。请打开「AI 设置」填写 API Key 和模型后重试。', 'red');
                return { code: 0, msg: '未填写 API Key', left: 9999 };
            }
            let lastErr = '';
            for (let attempt = 0; attempt < 2; attempt++) {
                try {
                    const prompt = aiPrompt(q, attempt > 0);
                    const text = await aiChat([
                        { role: 'system', content: '你是严谨的课程答题助手，只输出严格 JSON。' },
                        { role: 'user', content: prompt }
                    ]);
                    let obj = aiParseJSON(text);
                    if (!obj) obj = aiFallbackObj(q, text);
                    const ans = aiMapAnswer(q, obj);
                    if (!ans) throw new Error('AI 未给出可解析的答案（原始返回：' + String(text).replace(/\s+/g, ' ').slice(0, 120) + '）');
                    const typeName = ({ 0: '单选', 1: '多选', 2: '填空', 3: '判断', 4: '简答', 5: '名词解释', 6: '论述', 7: '计算' })[q.type] || '判断';
                    aiLog('AI 作答 [' + typeName + '] ' + q.tm.slice(0, 46) + ' → ' + ans.replace(/#!#/g, ' / ').replace(/#/g, ' / ') +
                        '（' + cfg.model + (cfg.effort !== 'auto' ? ' · 思考:' + cfg.effort : '') + ' · ' + ((Date.now() - startAt) / 1000).toFixed(1) + 's）', 'green');
                    return { code: 1, data: ans, left: 9999, msg: 'ai' };
                } catch (e) {
                    lastErr = (e && e.message) || String(e);
                    aiLog('AI 第 ' + (attempt + 1) + ' 次失败：' + lastErr, 'red');
                    if (attempt === 0) await sleep(900);
                }
            }
            return { code: 0, msg: 'AI 请求失败：' + lastErr, left: 9999 };
        } catch (e) {
            return { code: 0, msg: 'AI 处理异常：' + ((e && e.message) || e), left: 9999 };
        }
    }

    // ---------- 仅包含 AI 4 项设置的轻量面板 HTML / 绑定 / 样式 ----------
    function aiEffortOptions(modelId, curEffort) {
        let cached = [];
        try { cached = GM_getValue('aiModels', []) || []; } catch (e) { cached = []; }
        const m = (cached || []).find((x) => x && x.id === modelId);
        let levels = (m && Array.isArray(m.levels) && m.levels.length) ? m.levels.slice() : ['low', 'medium', 'high', 'max'];
        const cur = curEffort || aiGetCfg().effort || 'auto';
        if (cur !== 'auto' && cur !== 'none' && levels.indexOf(cur) < 0) levels.push(cur);
        const list = [['auto', '自动（服务端默认）'], ['none', '关闭思考']];
        levels.forEach((l) => list.push([l, AI_EFFORT_LABELS[l] || l]));
        return list;
    }
    function aiFormHTML() {
        const c = aiGetCfg();
        let cached = [];
        try { cached = GM_getValue('aiModels', []) || []; } catch (e) { cached = []; }
        const datalist = (cached || []).map((m) => '<option value="' + aiEsc(m.id) + '"' + (m.name && m.name !== m.id ? ' label="' + aiEsc(m.name) + '"' : '') + '></option>').join('');
        const effortOpts = aiEffortOptions(c.model, c.effort).map(([v, t]) =>
            '<option value="' + aiEsc(v) + '"' + (v === c.effort ? ' selected' : '') + '>' + aiEsc(t) + '</option>').join('');
        return '<div class="zm-ai-form">' +
            '<div class="zm-ai-row"><label>接口地址</label><input id="zm-ai-base" type="text" spellcheck="false" autocomplete="off" value="' + aiEsc(c.baseUrl) + '" placeholder="https://api.deepseek.com"></div>' +
            '<div class="zm-ai-row"><label>API Key</label><input id="zm-ai-key" type="password" spellcheck="false" autocomplete="off" value="' + aiEsc(c.apiKey) + '" placeholder="sk-..."></div>' +
            '<div class="zm-ai-row"><label>模型</label><input id="zm-ai-model" type="text" spellcheck="false" autocomplete="off" list="zm-ai-model-list" value="' + aiEsc(c.model) + '" placeholder="deepseek-flash"><datalist id="zm-ai-model-list">' + datalist + '</datalist></div>' +
            '<div class="zm-ai-row"><label>思考程度</label><select id="zm-ai-effort">' + effortOpts + '</select></div>' +
            '<div class="zm-ai-actions"><span class="zm-link" id="zm-ai-test">测试连接 / 获取模型</span><span class="zm-status" id="zm-ai-status"></span></div>' +
            '</div>';
    }
    function bindAiForm(root) {
        if (!root || !root.querySelector) return;
        const base = root.querySelector('#zm-ai-base');
        const key = root.querySelector('#zm-ai-key');
        const model = root.querySelector('#zm-ai-model');
        const effort = root.querySelector('#zm-ai-effort');
        const testBtn = root.querySelector('#zm-ai-test');
        const status = root.querySelector('#zm-ai-status');
        const dl = root.querySelector('#zm-ai-model-list');
        if (!base || !key || !model || !effort) return;
        const save = () => aiSetCfg({ baseUrl: base.value.trim(), apiKey: key.value.trim(), model: model.value.trim(), effort: effort.value });
        root._zmAiSave = save;
        [base, key, model].forEach((el) => {
            el.addEventListener('change', save);
            el.addEventListener('blur', save);
        });
        effort.addEventListener('change', save);
        const setStatus = (text, cls) => {
            if (!status) return;
            status.textContent = text;
            status.className = 'zm-status' + (cls ? ' ' + cls : '');
        };
        const refreshEffort = () => {
            const cur = effort.value;
            effort.innerHTML = '';
            aiEffortOptions(model.value.trim(), cur).forEach(([v, t]) => {
                const o = document.createElement('option');
                o.value = v; o.textContent = t;
                if (v === cur) o.selected = true;
                effort.appendChild(o);
            });
        };
        const applyModels = (models) => {
            try { GM_setValue('aiModels', models || []); } catch (e) { }
            if (dl) {
                dl.innerHTML = '';
                (models || []).forEach((m) => {
                    const o = document.createElement('option');
                    o.value = m.id;
                    if (m.name && m.name !== m.id) o.label = m.name;
                    dl.appendChild(o);
                });
            }
            refreshEffort();
        };
        model.addEventListener('change', () => {
            save();
            try { applyModels(GM_getValue('aiModels', []) || []); } catch (e) { }
        });
        if (testBtn) {
            testBtn.addEventListener('click', async () => {
                save();
                setStatus('测试中…', '');
                testBtn.style.pointerEvents = 'none';
                try {
                    const r = await aiTest();
                    if (r.ok) {
                        if (r.models && r.models.length) {
                            applyModels(r.models);
                            setStatus('✓ 连接成功，发现 ' + r.models.length + ' 个模型', 'ok');
                        } else {
                            setStatus('✓ 连接成功' + (r.reply ? '，模型回复：' + r.reply : ''), 'ok');
                        }
                        aiLog('AI 连接测试成功' + (r.models && r.models.length ? '，模型：' + r.models.map((m) => m.id).join(' / ') : ''), 'green');
                    } else {
                        setStatus('✗ ' + (r.error || '连接失败'), 'err');
                        aiLog('AI 连接测试失败：' + (r.error || '未知错误'), 'red');
                    }
                } finally {
                    testBtn.style.pointerEvents = '';
                }
            });
        }
    }
    let aiCssInjected = false;
    function aiCss() {
        if (aiCssInjected) return;
        aiCssInjected = true;
        try {
            GM_addStyle(`
.zm-ai-form{display:flex;flex-direction:column;gap:8px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif;}
.zm-ai-row{display:flex;align-items:center;gap:8px;}
.zm-ai-row label{flex:0 0 68px;font-size:13px;color:#475569;white-space:nowrap;}
.zm-ai-row input,.zm-ai-row select{flex:1;min-width:0;height:34px;padding:0 10px;border:1px solid #cbd5e1;border-radius:9px;font-size:13px;outline:none;background:#fff;color:#0f172a;box-sizing:border-box;}
.zm-ai-row input:focus,.zm-ai-row select:focus{border-color:#2563eb;box-shadow:0 0 0 3px rgba(37,99,235,.12);}
.zm-ai-actions{display:flex;align-items:center;gap:10px;margin-top:2px;flex-wrap:wrap;}
.zm-link{color:#2563eb;cursor:pointer;font-size:13px;user-select:none;}
.zm-link:hover{text-decoration:underline;}
.zm-status{font-size:12px;color:#64748b;word-break:break-all;}
.zm-status.ok{color:#15803d;}
.zm-status.err{color:#b91c1c;}
.zm-shadow{position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:2147482999;}
.zm-modal{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(680px,92vw);max-height:88vh;overflow:auto;background:#fff;border-radius:18px;padding:24px 26px;z-index:2147483000;box-shadow:0 24px 80px rgba(15,23,42,.35);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif;color:#0f172a;box-sizing:border-box;}
.zm-modal-title{font-size:22px;font-weight:650;margin-bottom:4px;}
.zm-modal-sub{font-size:13px;color:#64748b;margin-bottom:14px;}
.zm-home-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px;}
.zm-btn{display:inline-flex;align-items:center;justify-content:center;height:38px;padding:0 16px;border-radius:999px;background:#eef2f7;color:#0f172a;font-size:14px;cursor:pointer;user-select:none;border:1px solid transparent;transition:background .15s;font-family:inherit;box-sizing:border-box;}
.zm-btn:hover{background:#e2e8f0;}
.zm-btn-primary{background:#2563eb;color:#fff;}
.zm-btn-primary:hover{background:#1d4ed8;}
.zm-btn-ghost{background:transparent;border-color:#cbd5e1;}
.zm-disabled{opacity:.55;pointer-events:none;}
.zm-page{max-width:1180px;margin:0 auto;padding:20px 20px 40px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif;color:#0f172a;}
.zm-head h1{font-size:26px;margin:0 0 6px;font-weight:650;}
.zm-head .zm-sub{color:#64748b;font-size:13px;margin-bottom:14px;}
.zm-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;}
@media(max-width:820px){.zm-grid{grid-template-columns:1fr;}}
.zm-card{background:#fff;border-radius:16px;padding:16px 18px;box-shadow:0 6px 24px rgba(15,23,42,.06);}
.zm-card-title{font-size:15px;font-weight:650;margin-bottom:12px;}
.zm-note{font-size:12px;color:#64748b;line-height:1.7;margin-top:8px;}
.zm-progress-row{display:flex;align-items:center;gap:10px;margin:12px 0 14px;}
.zm-progress-label{flex:0 0 52px;font-size:12px;color:#475569;white-space:nowrap;}
.zm-progress{flex:1;height:16px;background:#e2e8f0;border-radius:999px;overflow:hidden;box-shadow:inset 0 1px 2px rgba(15,23,42,.06);}
.zm-page #jdbar{height:100%;background:linear-gradient(90deg,#2563eb,#22c55e);border-radius:999px;transition:width .35s ease;min-width:3em;color:#fff;font-size:11px;font-weight:600;line-height:16px;text-align:center;overflow:hidden;white-space:nowrap;}
.zm-progress-text{font-size:12px;color:#475569;white-space:nowrap;min-width:118px;text-align:right;font-variant-numeric:tabular-nums;}
.zm-subprogress-row{margin-top:-6px;margin-bottom:14px;gap:10px;}
.zm-progress-sub{height:12px;}
.zm-page #zmsubbar{height:100%;background:linear-gradient(90deg,#0ea5e9,#22c55e);border-radius:999px;transition:width .35s ease;min-width:3em;color:#fff;font-size:10px;font-weight:600;line-height:12px;text-align:center;overflow:hidden;white-space:nowrap;}
.zm-subprogress-text{min-width:118px;}
.zm-speed-label{display:inline-flex;align-items:center;gap:6px;font-size:13px;color:#475569;}
.zm-speed-label select{height:34px;border:1px solid #cbd5e1;border-radius:9px;padding:0 8px;font-size:13px;background:#fff;color:#0f172a;outline:none;font-family:inherit;}
.zm-page #result{background:#f8fafc;color:#0f172a;border:1px solid #e2e8f0;border-radius:12px;padding:12px 14px;height:320px;overflow:auto;font:12px/1.7 ui-monospace,SFMono-Regular,Consolas,monospace;white-space:pre-wrap;word-break:break-word;}
.zm-quiz-card{display:flex;flex-direction:column;min-width:0;}
.zm-quiz-card #iframe_content{flex:1;height:320px;border-radius:12px;overflow:auto;background:#f8fafc;border:1px solid #e2e8f0;}
.zm-quiz-card #iframe_content iframe{width:100%!important;height:100%!important;border:0!important;display:block;background:#fff;}
.zm-quiz-empty{height:100%;display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:13px;padding:24px;text-align:center;box-sizing:border-box;}
.zm-page #log span{display:block;}
.zm-pop{position:fixed;top:70px;right:24px;width:min(580px,92vw);max-height:78vh;display:flex;flex-direction:column;background:#fff;border-radius:16px;box-shadow:0 18px 60px rgba(15,23,42,.25);z-index:2147483000;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif;font-size:13px;color:#0f172a;box-sizing:border-box;}
.zm-pop-head{height:40px;flex:0 0 40px;display:flex;align-items:center;justify-content:space-between;padding:0 10px 0 14px;background:#f8fafc;border-bottom:1px solid #e2e8f0;cursor:move;user-select:none;}
.zm-pop-title{font-weight:650;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.zm-pop-min{width:28px;height:28px;border:none;border-radius:8px;background:#e2e8f0;cursor:pointer;font-size:14px;line-height:28px;color:#334155;}
.zm-pop-body{padding:12px 14px;overflow:auto;display:flex;flex-direction:column;gap:10px;}
.zm-pop-base{font-size:13px;color:#0f172a;min-height:18px;}
.zm-pop-ai{border:1px solid #e2e8f0;border-radius:10px;padding:8px 10px;background:#f8fafc;}
.zm-pop-ai summary{cursor:pointer;font-size:13px;color:#334155;outline:none;user-select:none;}
.zm-pop-ai .zm-ai-form{margin-top:10px;}
.zm-pop-log{background:#f8fafc;color:#0f172a;border:1px solid #e2e8f0;border-radius:10px;padding:8px 10px;height:170px;overflow:auto;font:12px/1.6 ui-monospace,SFMono-Regular,Consolas,monospace;word-break:break-word;}
.zm-pop-log>div{margin-bottom:2px;}
`);
        } catch (e) { }
    }
    // ==================== 考试 / 作业页悬浮面板（仅 AI 4 项设置 + 日志） ====================
    class PopupTool {
        constructor(config = {}) {
            aiCss();
            this.HEADER_HEIGHT = 40;
            this.minimized = false;
            this._logs = [];
            this._dragging = false;
            this.popup = document.createElement('div');
            this.popup.className = 'zm-pop';
            const c = aiGetCfg();
            this.popup.innerHTML =
                '<div class="zm-pop-head">' +
                    '<span class="zm-pop-title">Zemanman 学习助手 · AI 版</span>' +
                    '<button class="zm-pop-min" title="最小化（最小化时自动作答暂停）">—</button>' +
                '</div>' +
                '<div class="zm-pop-body">' +
                    '<div class="zm-pop-base"></div>' +
                    '<details class="zm-pop-ai"' + (c.apiKey ? '' : ' open') + '>' +
                        '<summary>AI 设置（接口 / Key / 模型 / 思考程度）</summary>' +
                        aiFormHTML() +
                    '</details>' +
                    '<div class="zm-pop-log"></div>' +
                '</div>';
            (document.body || document.documentElement).appendChild(this.popup);
            this.head = this.popup.querySelector('.zm-pop-head');
            this.bodyEl = this.popup.querySelector('.zm-pop-body');
            this.baseEl = this.popup.querySelector('.zm-pop-base');
            this.logEl = this.popup.querySelector('.zm-pop-log');
            this.minBtn = this.popup.querySelector('.zm-pop-min');
            bindAiForm(this.popup);
            this.minBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.toggleMinimize();
            });
            // 拖动标题栏移动面板
            let sx = 0, sy = 0, ox = 0, oy = 0;
            this.head.addEventListener('mousedown', (e) => {
                if (e.target && e.target.closest && e.target.closest('button')) return;
                const r = this.popup.getBoundingClientRect();
                sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top;
                this._dragging = true;
                e.preventDefault();
            });
            document.addEventListener('mousemove', (e) => {
                if (!this._dragging) return;
                const w = this.popup.offsetWidth;
                const h = this.popup.offsetHeight;
                const nx = Math.min(Math.max(0, ox + e.clientX - sx), Math.max(0, window.innerWidth - w));
                const ny = Math.min(Math.max(0, oy + e.clientY - sy), Math.max(0, window.innerHeight - this.HEADER_HEIGHT));
                this.popup.style.left = nx + 'px';
                this.popup.style.top = ny + 'px';
                this.popup.style.right = 'auto';
                this.popup.style.bottom = 'auto';
            });
            document.addEventListener('mouseup', () => { this._dragging = false; });
            this.applyMinimize();
        }
        applyMinimize() {
            // 初始状态为“未最小化”，先按当前状态渲染
            if (this.minimized) {
                this.bodyEl.style.display = 'none';
                this.popup.style.height = this.HEADER_HEIGHT + 'px';
                this.minBtn.textContent = '＋';
            } else {
                this.bodyEl.style.display = '';
                this.popup.style.height = '';
                this.minBtn.textContent = '—';
            }
        }
        toggleMinimize() {
            this.minimized = !this.minimized;
            this.applyMinimize();
            if (this.minimized) this.addLog('已最小化：自动作答暂停，点「＋」恢复', 'orange');
        }
        addLog(str, color = 'black') {
            const now = new Date();
            const pad = (n) => String(n).padStart(2, '0');
            const line = '[' + pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds()) + '] ' + str;
            this._logs.push(line);
            if (this.logEl) {
                const div = document.createElement('div');
                div.style.color = color;
                div.innerHTML = line;
                this.logEl.appendChild(div);
                this.logEl.scrollTop = this.logEl.scrollHeight;
            }
        }
        loadLogs(arr) {
            (arr || []).forEach((l) => {
                this._logs.push(l);
                if (this.logEl) {
                    const div = document.createElement('div');
                    div.innerHTML = l;
                    this.logEl.appendChild(div);
                }
            });
            if (this.logEl) this.logEl.scrollTop = this.logEl.scrollHeight;
        }
        exportLogs() { return this._logs.slice(); }
        setBaseInfo(htmlString) { if (this.baseEl) this.baseEl.innerHTML = htmlString; }
        setRestCount(n) { /* 不再连接收费题库，保留空实现兼容原流程 */ }
        setToken(token) { /* 同上 */ }
    }
    let pass = true,
        $qqgroup = '',
        $w = unsafeWindow,
        $l = $w.location.href,
        $d = $w.document,
        $version = GM_info.script.version.replaceAll('.', ''),
        // 调用$s[value]可以获取url查询值
        $s = Object.fromEntries(new URLSearchParams($w.location.search)),
        $protocol = $w.location.protocol + "//",
        getCookie = name => `; ${document.cookie}`.split(`; ${name}=`).pop().split(';').shift(),
        $uid = getCookie('UID') || getCookie('_uid') || $s['uid'],
        // 自己封装的仿layer弹窗，因为从外部调用js可能受网络影响
        $layer = (info, title = '提示', callback = false) => {
            GM_addStyle(`.shadow {
        position: absolute;
        top: -20px;
        left: 0;
        width: 100%;
        height: 110%;
        background-color: #000;
        opacity: 0.3;
        z-index:9998
    }
    .alert {
        position: absolute;
        top: 50vh;
        left: 50vw;
        transform: translate(-50%, -50%);
        min-width: 260px;
        max-width: 400px;
        background-color: #fff;
        border-radius: 2px;
        box-shadow: 1px 1px 50px rgba(0, 0, 0, .3);
        padding: 0;
        z-index:9999;
    }
    .alert .alertHead {
        padding: 0 80px 0 20px;
        height: 42px;
        line-height: 42px;
        border-bottom: 1px solid #eee;
        font-size: 14px;
        color: #333;
        overflow: hidden;
        background-color: #F8F8F8;
        border-radius: 2px 2px 0 0;
    }
    .alert .alertBody {
        padding: 20px;
        line-height: 24px;
        word-break: break-all;
        overflow: hidden;
        font-size: 14px;
        overflow-x: hidden;
        overflow-y: auto;
    }
    .alert .buttons {
        text-align: right;
        padding: 0 15px 12px;
        pointer-events: auto;
        user-select: none;
        -webkit-user-select: none;
    }
    .alert .buttons .button {
        display: inline-block;
        height: 28px;
        line-height: 28px;
        margin: 5px 5px 0;
        padding: 0 15px;
        border-radius: 2px;
        border-color: #1E9FFF;
        background-color: #1E9FFF;
        color: #fff;
        cursor: pointer;
    }
    .alert .buttons span:hover {
        opacity: .9;
        text-decoration: none;
    }`)
            const body = $d.body;
            const shadow = $d.createElement('div');
            const alert = $d.createElement('div');
            const alertHead = $d.createElement('div');
            const alertBody = $d.createElement('div');
            const closeFunction = () => {
                shadow.remove();
                alert.remove();
            }
            shadow.classList.add('shadow');
            alert.classList.add('alert');
            alertHead.classList.add('alertHead');
            alertBody.classList.add('alertBody');
            alertHead.innerHTML = title
            alertBody.innerHTML = info;
            alert.appendChild(alertHead)
            alert.appendChild(alertBody)
            const buttons = $d.createElement('div');
            const button = $d.createElement('span');
            buttons.classList.add('buttons');
            button.classList.add('button');
            button.innerHTML = '确定';
            if (callback !== false) {
                button.addEventListener('click', () => {
                    closeFunction()
                    callback()
                });
            } else {
                button.addEventListener('click', closeFunction);
            }
            buttons.appendChild(button);
            alert.appendChild(buttons)
            body.appendChild(shadow);
            body.appendChild(alert);
            return true
        },
        // 根据ascii排序数组元素
        $ascii = (str) => {
            return str.split('').sort((a, b) => a.charCodeAt(0) - b.charCodeAt(0)).join('');
        },
        // 生成随机32位字符串
        randomString = (z = false) => {
            let t = "abcdef1234567890",
                result = ''
            z && (t += "ghijklmnopqrstuvwxyz")
            for (let i = 0; i < 32; i++) {
                const randomIndex = Math.floor(Math.random() * t.length);
                result += t[randomIndex];
            }
            return result
        },
        // 生成随机毫秒数，例如$(1,2)可能返回1500
        $n = function (min, max) {
            if (arguments.length == 1) {
                max = min + 1;
                if (min > 1) {
                    min = min - 1
                }
            } else if (arguments.length == 0) {
                min = 4;
                max = 6;
            }
            return (Math.random() * (max - min) + min).toFixed(3) * 1000;
        },
        // sleep函数，使用await调用
        sleep = (interval) => {
            return new Promise((success, fail) => {
                setTimeout(success, interval);
            });
        },
        hostList = [
            'https://ai.local/'
        ],
        host = 'https://ai.local/',
        handleImgs = (s) => {
            // 去除字符串中的style与script标签和其中的内容
            s = s.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '').replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
            let imgEs = s.match(/(<img([^>]*)>)/ig)
            // 提取html中的图片
            if (imgEs) {
                for (let j = 0, k = imgEs.length; j < k; j++) {
                    let div = $d.createElement('div')
                    div.innerHTML = imgEs[j]
                    if (div.children.length < 1) {
                        continue
                    }
                    let src = div.children[0].getAttribute('src')
                    src && (s = s.replace(imgEs[j], src.replace(/http[s]?:\/\//, '')));
                }
            }
            // 提取iframe（音频内容），转化为纯文本链接
            let iframeEs = s.match(/(<iframe([^>]*)>)/ig);
            if (iframeEs) {
                for (let j = 0, k = iframeEs.length; j < k; j++) {
                    let div = $d.createElement('div')
                    div.innerHTML = iframeEs[j]
                    let src = div.children[0].getAttribute('_src') || div.children[0].getAttribute('src')
                    src && (s = s.replace(iframeEs[j], src.replace(/http[s]?:\/\//, '')));
                }
            }
            // 提取audio标签（旧版音频）
            let div = $d.createElement('div')
            div.innerHTML = s
            let audioPlayers = div.querySelectorAll('.audioReader')
            for (let audioPlayer of audioPlayers) {
                let source = audioPlayer.querySelector('source')
                let src = ''
                if (source) {
                    src = source.getAttribute('src')
                    if (src) {
                        src = src.replace(/http[s]?:\/\//, '')
                    }
                }
                audioPlayer.innerHTML = src
            }
            s = div.innerHTML
            return s
        },
        // 格式化字符串
        beforeTrim = (s) => {
            return handleImgs(s)
                .replaceAll(/([\x00-\x1F\x7F]|\s){2,}/g, ' ')
                .replaceAll(/<[^>]*>/g, '')
                .replaceAll('javascript:void(0);', '')
                .replaceAll(" ", '')
                .replace(/^([\x00-\x1F\x7F]|\s)+/ig, '')
                .replace(/([\x00-\x1F\x7F]|\s)+$/ig, '')
                .replaceAll("&nbsp;", '')
        },
        trim = (s) => {
            return handleImgs(s)
                .replaceAll(/([\x00-\x1F\x7F]|\s){2,}/g, ' ')
                .replaceAll(/<[^>]*>/g, '')
                .replaceAll('javascript:void(0);', '')
                .replaceAll("，", ",")
                .replaceAll("。", ".")
                .replaceAll("？", "?")
                .replaceAll("！", "!")
                .replaceAll("：", ":")
                .replaceAll("；", ";")
                .replaceAll("“", '"')
                .replaceAll("”", '"')
                .replaceAll("‘", "'")
                .replaceAll("’", "'")
                .replaceAll("（", "(")
                .replaceAll("）", ")")
                .replaceAll("【", "[")
                .replaceAll("】", "]")
                .replaceAll("、", ",")
                .replaceAll("\"", '*')
                .replaceAll("&nbsp;", '')
                .replaceAll("'", '*')
                .replaceAll("%", '*')
                .replaceAll(" ", '')
                .replace(/^([\x00-\x1F\x7F]|\s)+/ig, '')
                .replace(/([\x00-\x1F\x7F]|\s)+$/ig, '');
        },
        isSameDomain = (url1, url2) => {
            // 判断请求前后两个url是否为同域
            if (url1.indexOf('http') !== 0) {
                // 直接请求路径，说明与页面同域，替换为页面url
                url1 = $l
            }
            try {
                const currentUrl = new URL(url1);
                const testUrl = new URL(url2);
                // 比较主机名（hostname）是否相同
                return currentUrl.hostname === testUrl.hostname;
            } catch (error) {
                return false;
            }
        },
        request = (data) => {
            let hosts = window.location.href.match(/https:\/\/webvpn\.(.*?)\/https\/[0-9a-z]+\//)
            if (Array.isArray(hosts) && hosts.length > 0) {
                try {
                    if (data.headers && data.headers.Referer) {//修改referer为vpn
                        try {
                            const refererObj = new URL(data.headers.Referer)
                            data.headers.Referer = hosts[0].slice(0, -1) + refererObj.pathname + refererObj.search + refererObj.hash
                        } catch (e) {
                            console.log(e)
                        }
                    }
                    const urlObj = new URL(data.url)
                    data.url = hosts[0].slice(0, -1) + urlObj.pathname + urlObj.search + urlObj.hash
                } catch (e) {//data.url是个路径，不是完整url
                    if (data.url.charAt(0) == '/') {
                        data.url = hosts[0].slice(0, -1) + data.url
                    } else {
                        data.url = hosts[0] + data.url
                    }
                    console.log(e)
                }
                if (!data.url.includes('&enlink-vpn')) {
                    data.url += '&enlink-vpn'
                }
            }//如果检测到校园网，自动重建请求到校园网节点
            return new Promise((success, fail) => {
                if (data.method == undefined) {
                    data.method = 'GET';
                }
                data.method = data.method.toUpperCase()
                if (data.timeout == undefined) {
                    data.timeout = 10000;
                }
                if (!data.headers) {
                    data.headers = {}
                }
                data.headers['Accept-Language'] = 'zh-CN,zh;q=0.9';
                data.onload = function (res) {
                    if (res.responseText.includes('<title>用户登录</title>')) {
                        // 请求后跳转到登录页，说明cookie出现异常（此问题易出现在篡改猴5.2.0版本与同期部分篡改猴beta版）
                        if (isSameDomain(data.url, $l)) {
                            let method = data.method
                            // 是否与页面同域，如果是就改用xhr
                            const xhr = new XMLHttpRequest()
                            xhr.open(method, data.url, true)
                            xhr.onreadystatechange = function () {
                                if (xhr.readyState === XMLHttpRequest.DONE) {
                                    if (xhr.status >= 200 && xhr.status < 300) {
                                        let res = {
                                            responseText: xhr.responseText,
                                            status: xhr.status
                                        }
                                        success(res)
                                    } else {
                                        success(false)
                                    }
                                }
                            }
                            xhr.onerror = function () {
                                alert('登录状态失效，请重新登陆超星');
                                $w.location.href = $protocol + $w.location.host.replace(/mooc(.*?)\./ig, 'passport2.') + '/login?fid=&newversion=true&refer=' + encodeURIComponent($l)
                            }
                            xhr.timeout = data.timeout
                            if (method === 'POST' && data.data) {
                                if (data.headers) {
                                    for (let i in data.headers) {
                                        xhr.setRequestHeader(i, data.headers[i])
                                    }
                                }
                                xhr.send(data.data)
                            } else {
                                xhr.send()
                            }
                        }
                    } else {
                        success(res)
                    }
                }
                data.onerror = function (e) {
                    const hosts = data.url.match(/^http(s)?:\/\/(.*?)\//)
                    if (hosts && hosts.length > 0) {
                        let host = hosts[0].replace(/^http(s)?:\/\//, '').replace('\/', '');
                        if (typeof e == 'object' && e.error && e.error.includes('Refused to connect to')) {
                            $w.logs.addLog('<br><font color="red">刚刚有一个跨域请求发送失败</font><br>👇请编辑脚本代码，将下方蓝色代码填入脚本指定空白中👇<br><h4><font color="blue">// @connect      ' + host + '</font></h4>👆请编辑脚本代码，将上面蓝色代码填入脚本指定空白中👆<br>别忘了保存并刷新页面哦');
                            $w.wait = true;
                        } else if (typeof e == 'string' && e.includes('permission')) {
                            $w.logs.addLog('<br><font color="red">刚刚有一个跨域请求发送失败</font><br>👇请编辑脚本代码，将下方蓝色代码填入脚本指定空白中👇<br><h4><font color="blue">// @connect      ' + host + '</font></h4>👆请编辑脚本代码，将上面蓝色代码填入脚本指定空白中👆<br>别忘了保存并刷新页面哦');
                            $w.wait = true;
                        }
                    }
                    try { $w.logs.addLog('请求错误，请检查网络连接', 'red'); } catch (e) { }
                    if (!$l.includes('chaoxing.com')) {
                        let classId = $s['clazzid'] || $s['classid'] || $s['classId'] || $s['classId'],
                            courseId = $s['courseid'] || $s['courseId'];
                        if (confirm('检测到您使用的是学校定制学习通，可能会出现使用问题\n可以尝试切换到学习通官方页面（需要重新登陆），是否切换？')) {
                            $w.location.href = 'http://passport2.chaoxing.com/login?refer=http%3A%2F%2Fmooc1.chaoxing.com%2Fvisit%2Fstucoursemiddle%3Fcourseid%3D' + courseId + '%26clazzid%3D' + classId + '%26vc%3D1%26ismooc2%3D1%26v%3D2%26r%3D1&newversion=true&_blank=0';
                        }
                    }
                    console.log(e);
                    success(false);
                }
                data.ontimeout = function () {
                    success(false);
                }
                GM_xmlhttpRequest(data);
            })
        },
        brequest = (data) => {
            // 原脚本的收费题库接口改为本地 AI：命中 /api/query 时直接走 AI，不发网络请求
            try {
                const u = String((data && data.url) || '');
                if (u.includes('/api/query')) {
                    return aiAnswerQuery(data);
                }
                if (u.includes('/api/')) {
                    return Promise.resolve({ code: 1, status: 't', data: 9999, left: 9999, msg: '' });
                }
            } catch (e) { }
            return new Promise((success, fail) => {
                if (data.url.includes('?')) {
                    data.url += '&'
                } else {
                    data.url += '?'
                }
                data.url += 'ran=' + String(Date.now())
                if (!data.method) {
                    data.method = 'get'
                }
                if (!data.timeout) {
                    data.timeout = 1e4
                }
                data.ontimeout = data.onerror = function () {
                    success(false)
                }
                data.onload = function (res) {
                    try {
                        success(JSON.parse(res.responseText));
                    } catch (e) {
                        console.log(e);
                        success(false);
                    }
                }
                GM_xmlhttpRequest(data);
            })
        },
        tkLeft = (left, tkToken) => {
            // 不再连接收费题库，保留空实现兼容原流程
            $w.left = 9999;
        },
        ctk = (token) => {
            $w.left = 9999;
        },
        // 检查字符串是否为判断题答案
        panDuan = str => {
            const right = ['正确', '对', '是', 'T', '√', 'ri', 'true', 'A']
            const wrong = ['错误', '错', '否', 'F', '×', 'wr', 'false', 'B']
            let result = false
            right.forEach(e => {
                if (str.includes(e)) {
                    result = 'r'
                }
            })
            wrong.forEach(e => {
                if (str.includes(e)) {
                    result = 'w'
                }
            })
            return result
        },
        // 检查脚本是否多开
        checkDuoKai = () => {
            if ($w.top !== $w) {
                return false;
            }
            try {
                // 在页面添加一个全局数组，如果数组元素数量>2，就是多开了
                $w.checkConcurrency.push(6);
            } catch {
                $w.checkConcurrency = [6];
            }
            const scriptNum = $w.checkConcurrency.length
            if (scriptNum > 1) {
                alert(`【Zemanman 学习助手】\n\n请勿多开此脚本，您开启了${scriptNum}个，请删除多余脚本\n\n请检查您是否同时安装了多个相同的脚本\n是否同时安装了多个脚本管理器：脚本猫、暴力猴、油猴等\n是否有脚本管理器插件被归档至扩展按钮中`);
                return true;
            }
            return false;
        },
        // 使用textarea元素来去除html中奇奇怪怪的符号
        decodeHtmlEntities = text => {
            const textarea = $d.createElement('textarea');
            textarea.innerHTML = text;
            return textarea.value;
        },
        md5 = (str) => {
            function hex_md5(s) {
                return binl2hex(core_md5(str2binl(s), s.length * 8));
            }
            function core_md5(x, len) {
                x[len >> 5] |= 0x80 << ((len) % 32);
                x[(((len + 64) >>> 9) << 4) + 14] = len;
                let a = 1732584193;
                let b = -271733879;
                let c = -1732584194;
                let d = 271733878;
                for (let i = 0; i < x.length; i += 16) {
                    let olda = a;
                    let oldb = b;
                    let oldc = c;
                    let oldd = d;
                    a = md5_ff(a, b, c, d, x[i + 0], 7, -680876936);
                    d = md5_ff(d, a, b, c, x[i + 1], 12, -389564586);
                    c = md5_ff(c, d, a, b, x[i + 2], 17, 606105819);
                    b = md5_ff(b, c, d, a, x[i + 3], 22, -1044525330);
                    a = md5_ff(a, b, c, d, x[i + 4], 7, -176418897);
                    d = md5_ff(d, a, b, c, x[i + 5], 12, 1200080426);
                    c = md5_ff(c, d, a, b, x[i + 6], 17, -1473231341);
                    b = md5_ff(b, c, d, a, x[i + 7], 22, -45705983);
                    a = md5_ff(a, b, c, d, x[i + 8], 7, 1770035416);
                    d = md5_ff(d, a, b, c, x[i + 9], 12, -1958414417);
                    c = md5_ff(c, d, a, b, x[i + 10], 17, -42063);
                    b = md5_ff(b, c, d, a, x[i + 11], 22, -1990404162);
                    a = md5_ff(a, b, c, d, x[i + 12], 7, 1804603682);
                    d = md5_ff(d, a, b, c, x[i + 13], 12, -40341101);
                    c = md5_ff(c, d, a, b, x[i + 14], 17, -1502002290);
                    b = md5_ff(b, c, d, a, x[i + 15], 22, 1236535329);
                    a = md5_gg(a, b, c, d, x[i + 1], 5, -165796510);
                    d = md5_gg(d, a, b, c, x[i + 6], 9, -1069501632);
                    c = md5_gg(c, d, a, b, x[i + 11], 14, 643717713);
                    b = md5_gg(b, c, d, a, x[i + 0], 20, -373897302);
                    a = md5_gg(a, b, c, d, x[i + 5], 5, -701558691);
                    d = md5_gg(d, a, b, c, x[i + 10], 9, 38016083);
                    c = md5_gg(c, d, a, b, x[i + 15], 14, -660478335);
                    b = md5_gg(b, c, d, a, x[i + 4], 20, -405537848);
                    a = md5_gg(a, b, c, d, x[i + 9], 5, 568446438);
                    d = md5_gg(d, a, b, c, x[i + 14], 9, -1019803690);
                    c = md5_gg(c, d, a, b, x[i + 3], 14, -187363961);
                    b = md5_gg(b, c, d, a, x[i + 8], 20, 1163531501);
                    a = md5_gg(a, b, c, d, x[i + 13], 5, -1444681467);
                    d = md5_gg(d, a, b, c, x[i + 2], 9, -51403784);
                    c = md5_gg(c, d, a, b, x[i + 7], 14, 1735328473);
                    b = md5_gg(b, c, d, a, x[i + 12], 20, -1926607734);
                    a = md5_hh(a, b, c, d, x[i + 5], 4, -378558);
                    d = md5_hh(d, a, b, c, x[i + 8], 11, -2022574463);
                    c = md5_hh(c, d, a, b, x[i + 11], 16, 1839030562);
                    b = md5_hh(b, c, d, a, x[i + 14], 23, -35309556);
                    a = md5_hh(a, b, c, d, x[i + 1], 4, -1530992060);
                    d = md5_hh(d, a, b, c, x[i + 4], 11, 1272893353);
                    c = md5_hh(c, d, a, b, x[i + 7], 16, -155497632);
                    b = md5_hh(b, c, d, a, x[i + 10], 23, -1094730640);
                    a = md5_hh(a, b, c, d, x[i + 13], 4, 681279174);
                    d = md5_hh(d, a, b, c, x[i + 0], 11, -358537222);
                    c = md5_hh(c, d, a, b, x[i + 3], 16, -722521979);
                    b = md5_hh(b, c, d, a, x[i + 6], 23, 76029189);
                    a = md5_hh(a, b, c, d, x[i + 9], 4, -640364487);
                    d = md5_hh(d, a, b, c, x[i + 12], 11, -421815835);
                    c = md5_hh(c, d, a, b, x[i + 15], 16, 530742520);
                    b = md5_hh(b, c, d, a, x[i + 2], 23, -995338651);
                    a = md5_ii(a, b, c, d, x[i + 0], 6, -198630844);
                    d = md5_ii(d, a, b, c, x[i + 7], 10, 1126891415);
                    c = md5_ii(c, d, a, b, x[i + 14], 15, -1416354905);
                    b = md5_ii(b, c, d, a, x[i + 5], 21, -57434055);
                    a = md5_ii(a, b, c, d, x[i + 12], 6, 1700485571);
                    d = md5_ii(d, a, b, c, x[i + 3], 10, -1894986606);
                    c = md5_ii(c, d, a, b, x[i + 10], 15, -1051523);
                    b = md5_ii(b, c, d, a, x[i + 1], 21, -2054922799);
                    a = md5_ii(a, b, c, d, x[i + 8], 6, 1873313359);
                    d = md5_ii(d, a, b, c, x[i + 15], 10, -30611744);
                    c = md5_ii(c, d, a, b, x[i + 6], 15, -1560198380);
                    b = md5_ii(b, c, d, a, x[i + 13], 21, 1309151649);
                    a = md5_ii(a, b, c, d, x[i + 4], 6, -145523070);
                    d = md5_ii(d, a, b, c, x[i + 11], 10, -1120210379);
                    c = md5_ii(c, d, a, b, x[i + 2], 15, 718787259);
                    b = md5_ii(b, c, d, a, x[i + 9], 21, -343485551);
                    a = safe_add(a, olda);
                    b = safe_add(b, oldb);
                    c = safe_add(c, oldc);
                    d = safe_add(d, oldd);
                }
                return Array(a, b, c, d);
            }
            function md5_cmn(q, a, b, x, s, t) {
                return safe_add(bit_rol(safe_add(safe_add(a, q), safe_add(x, t)), s), b);
            }
            function md5_ff(a, b, c, d, x, s, t) {
                return md5_cmn((b & c) | ((~b) & d), a, b, x, s, t);
            }
            function md5_gg(a, b, c, d, x, s, t) {
                return md5_cmn((b & d) | (c & (~d)), a, b, x, s, t);
            }
            function md5_hh(a, b, c, d, x, s, t) {
                return md5_cmn(b ^ c ^ d, a, b, x, s, t);
            }
            function md5_ii(a, b, c, d, x, s, t) {
                return md5_cmn(c ^ (b | (~d)), a, b, x, s, t);
            }
            function safe_add(x, y) {
                let lsw = (x & 0xFFFF) + (y & 0xFFFF);
                let msw = (x >> 16) + (y >> 16) + (lsw >> 16);
                return (msw << 16) | (lsw & 0xFFFF);
            }
            function bit_rol(num, cnt) {
                return (num << cnt) | (num >>> (32 - cnt));
            }
            function str2binl(str) {
                let bin = Array();
                for (let i = 0; i < str.length * 8; i += 8)
                    bin[i >> 5] |= (str.charCodeAt(i / 8) & 255) << (i % 32);
                return bin;
            }
            function binl2hex(binarray) {
                let hex_tab = "0123456789abcdef";
                let str = "";
                for (let i = 0; i < binarray.length * 4; i++) {
                    str += hex_tab.charAt((binarray[i >> 2] >> ((i % 4) * 8 + 4)) & 0xF) +
                        hex_tab.charAt((binarray[i >> 2] >> ((i % 4) * 8)) & 0xF);
                }
                return str;
            }
            return hex_md5(str)
        },
        getTkToken = () => 'ai',
        register = () => Promise.resolve({ code: 1 }),
        tokenGetter = () => Promise.resolve([false, 'ai']),
        hostCheck = () => { host = 'https://ai.local/'; return Promise.resolve(host); };
    // 固定任务开关（不再让用户自定义）：视频 / 文档 / 章节测试 / 直播 / 自动提交 / AI 答题 全部开启
    try {
        $w.left = 9999;
        GM_setValue('tkLeft', 9999);
        ['doVideo', 'doDocument', 'doWork', 'doLive', 'autoSubmit', 'doAI', 'aiAnswer', 'doRenwu'].forEach((k) => GM_setValue(k, true));
        ['doNoMission'].forEach((k) => GM_setValue(k, false));
    } catch (e) { }
    if (checkDuoKai()) {
        return;
    }
    // ==================== 课程首页：显示轻量控制面板 ====================
    if ($l.includes('/mycourse/stu?') || $l.includes('mycourse/studentcourse?')) {
        // 判断是否为旧版页面：URL 里有没有包含 /mooc2-ans
        let newVersion = true
        if (!$l.includes('/mooc2-ans')) {
            newVersion = false
        }
        let nowTime = Math.round(new Date() / 1000)
        if ($l.includes('/mycourse/stu?')) {
            GM_setValue('cross_origin_check', nowTime)
        }
        if ($l.includes('mycourse/studentcourse?')) {
            let cross_origin_check = GM_getValue('cross_origin_check', 0)
            GM_setValue('cross_origin_check', 0)
            if ($w.top != $w && nowTime - cross_origin_check < 3) {
                return true
            }
            if (GM_getValue('directToWork', false)) {
                GM_setValue('directToWork', false)
                const workButton = $d.querySelector('.workTip')
                if (!workButton) {
                    const buttons = [...$d.querySelectorAll('div.navshow>ul>li>a')];
                    let classId = false;
                    let courseId = false;
                    let enc = false;
                    buttons.forEach(a => {
                        const href = a.href
                        const zclassId = href.match(/classId=([^&]+)/i)?.[1]
                        if (zclassId) classId = zclassId
                        const zcourseId = href.match(/courseId=([^&]+)/i)?.[1]
                        if (zcourseId) courseId = zcourseId
                        const zenc = href.match(/enc=([^&]+)/i)?.[1]
                        if (zenc) enc = zenc
                    });
                    if (classId && courseId && enc) {
                        $w.location.href = `/mooc-ans/work/getAllWork?classId=${classId}&courseId=${courseId}&enc=${enc}`
                    } else {
                        $layer('无法自动跳转作业页面，请手动打开作业列表')
                    }
                } else {
                    $d.querySelector('.workTip').previousSibling.click()
                }
                return
            }
        } else {
            setTimeout(() => {
                let hosts = window.location.href.match(/https:\/\/webvpn\.(.*?)\/https\/[0-9a-z]+\//)
                if (Array.isArray(hosts) && hosts.length > 0) {
                    $w.backToOld()
                }
            }, 1000)
            setTimeout(e => {
                const pagehead = $d.querySelector('.headRight')
                if (pagehead && !pagehead.innerHTML.includes('回到旧版')) {
                    let a = $d.createElement('a')
                    a.setAttribute('href', 'javascript:;')
                    a.setAttribute('class', "backOld fl")
                    a.setAttribute('onclick', "backToOld()")
                    a.innerHTML = "回到旧版"
                    pagehead.prepend(a)
                }
            }, 2000)
        }
        const body = $d.querySelector("body")
        const div = $d.createElement('div')
        div.setAttribute('id', 'zm-home-wrap')
        const entrance = (host) => {
            let hosts = window.location.href.match(/https:\/\/webvpn\.(.*?)\/https\/[0-9a-z]+\//)
            if (Array.isArray(hosts) && hosts.length > 0) {
                host = hosts[0].slice(0, -1)
            }
            let classId = $s['clazzid'] || $s['classid'] || $s['classId'] || $s['classId'],
                courseId = $s['courseid'] || $s['courseId'],
                cpi = $s['cpi'] || '',
                courseName = $d.title.replace('-首页', '')
            return host + `/mooc-ans/course/999999999${$version}.html?ut=s&classid=` + classId + '&courseid=' + courseId + '&cpi=' + cpi + '&coursename=' + courseName + '&uid=' + $uid
        }
        aiCss()
        div.innerHTML = `
        <div class="zm-shadow" id="zm-home-shadow"></div>
        <div class="zm-modal" id="skpannel">
            <div class="zm-modal-title">Zemanman 学习助手 · AI 版</div>
            <div class="zm-modal-sub">配置好 AI 后，点下方按钮开始。答题全部由你自己的 AI 接口完成，不接收费题库。</div>
            ${aiFormHTML()}
            <div class="zm-home-actions">
                <span class="zm-btn zm-btn-primary" id="dosk">刷章节（视频 / 文档 / 章节测试）</span>
                <span class="zm-btn" id="doHomework">刷作业</span>
                <span class="zm-btn" id="doExam">刷考试</span>
                <span class="zm-btn zm-btn-ghost" id="canclesk">关闭</span>
            </div>
            <div class="zm-note">首次使用先填 API Key 并点「测试连接 / 获取模型」。浏览器弹出跨域请求提示时请选「总是允许」。</div>
        </div>`
        hostCheck().then(() => {
            setTimeout(() => {
                const tempUIdElement = $d.querySelector("input[name='userId']") || $d.querySelector("input[id='uploadUid']")
                if (tempUIdElement && !$uid) $uid = tempUIdElement.value
                body.appendChild(div)
                const warning = $d.querySelector('.warn-txt') || $d.querySelector('.continue-study')
                const warns = ["已開啟結課", "本课程已结课", "已开启结课"]
                let jkdata = GM_getValue('jkdata', {})
                let classId = $s['clazzid'] || $s['classid'] || $s['classId'] || $s['classId']
                let jk = false
                if (warning) {
                    warns.forEach(e => {
                        if (warning.innerHTML.includes(e)) {
                            jk = true
                            jkdata[classId] = true
                            GM_setValue('jkdata', jkdata)
                        }
                    })
                }
                if (!jk && jkdata[classId]) {
                    jkdata[classId] = false
                    GM_setValue('jkdata', jkdata)
                }
                bindAiForm(div)
                const pannel = div.querySelector('#skpannel')
                const hidePannel = () => { pannel.style.display = 'none'; div.querySelector('#zm-home-shadow').style.display = 'none'; }
                div.querySelector('#zm-home-shadow').addEventListener('click', hidePannel)
                div.querySelector('#dosk').addEventListener('click', () => {
                    if (div._zmAiSave) div._zmAiSave()
                    hidePannel()
                    try { GM_setValue('autostart', true) } catch (e) { }
                    let jumpUrl;
                    if (newVersion) {
                        jumpUrl = entrance(($w.ServerHost && $w.ServerHost.mooc1Domain) || 'https://mooc1.chaoxing.com')
                    } else {
                        jumpUrl = entrance("https://" + $w.location.host)
                    }
                    GM_xmlhttpRequest({
                        method: "GET",
                        url: jumpUrl,
                        timeout: 5000,
                        onload: function (response) {
                            if (response.status >= 200 && response.status < 300) {
                                window.top.location.href = jumpUrl
                            } else {
                                window.top.location.href = jumpUrl.replace('https://', 'http://')
                            }
                        },
                        onerror: function () {
                            window.top.location.href = jumpUrl.replace('https://', 'http://')
                        },
                        ontimeout: function () {
                            window.top.location.href = jumpUrl.replace('https://', 'http://')
                        }
                    });
                })
                div.querySelector('#doHomework').addEventListener('click', () => {
                    hidePannel()
                    try {
                        if (newVersion) {
                            const b = $d.querySelector('.zy')
                            if (b) b.click(); else $layer('没有找到作业入口，请手动进入作业页面')
                        } else {
                            const b = $d.querySelector('.workTip')
                            if (b) b.previousSibling.click(); else $layer('没有找到作业入口，请手动进入作业页面')
                        }
                    } catch (e) { $layer('打开作业入口失败：' + ((e && e.message) || e)) }
                })
                div.querySelector('#doExam').addEventListener('click', () => {
                    hidePannel()
                    try {
                        if (newVersion) {
                            const b = $d.querySelector('.ks')
                            if (b) b.click(); else $layer('没有找到考试入口，请手动进入考试页面')
                        } else {
                            const b = $d.querySelector('.testTip')
                            if (b) b.previousSibling.click(); else $layer('没有找到考试入口，请手动进入考试页面')
                        }
                    } catch (e) { $layer('打开考试入口失败：' + ((e && e.message) || e)) }
                })
                div.querySelector('#canclesk').addEventListener('click', hidePannel)
            }, 800);
        })
    }
    // 刷章节页面
    else if ($l.includes('.html?ut=s&classid') && $l.includes('/mooc-ans/course/') && !$l.includes('passport2')) {
        $w.wait = false;
        // 某些脚本在某些脚本插件运行时会导致此脚本版本号异常
        if (!$version || $version == '' || $version == undefined) {
            alert('请关闭其他同类型脚本，否则此脚本无法正常运行');
        }
        $d.getElementsByTagName('body')[0].innerHTML = '加载中...';
        let beisu = Number(GM_getValue('beisu', 1)) || 1,
            vgqtlv = 80
        const checkIframe = function (iframe) {
            return new Promise((success, fail) => {
                iframe.onload = function () {
                    success();
                }
            })
        }
        async function main() {
            $d.querySelector('html').innerHTML = `
<!DOCTYPE html>
<html lang="zh">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Zemanman 学习助手 · AI 版</title>
</head>
<body style="margin:0;background:#f1f5f9;">
<div class="zm-page">
    <div class="zm-head">
        <h1 id="courseName">课程学习</h1>
        <div class="zm-sub">Zemanman 学习助手 · AI 版 —— 视频 / 文档 / 章节测试 / 直播 / 作业 / 考试全部自动处理</div>
    </div>
    <div class="zm-grid">
        <div class="zm-card">
            <div class="zm-card-title">AI 设置</div>
            ${aiFormHTML()}
            <div class="zm-note">AI 只保留这 4 项；首次使用填 Key 并点「测试连接 / 获取模型」，弹跨域提示时选「总是允许」。</div>
        </div>
        <div class="zm-card">
            <div class="zm-card-title">任务</div>
            <div style="font-size:14px;color:#334155;line-height:2;">任务点：共 <b id="totalNum">-</b> 个，剩余 <b id="leftNum">-</b> 个</div>
            <div class="zm-progress-row">
                <span class="zm-progress-label">总进度</span>
                <div class="zm-progress"><div id="jdbar" style="width:0%;min-width:3em;">0%</div></div>
                <span id="zm-progress-text" class="zm-progress-text">0%</span>
            </div>
            <div class="zm-progress-row zm-subprogress-row">
                <span class="zm-progress-label">当前任务</span>
                <div class="zm-progress zm-progress-sub"><div id="zmsubbar" style="width:0%;min-width:3em;">0%</div></div>
                <span id="zm-subprogress-text" class="zm-progress-text zm-subprogress-text">0%</span>
            </div>
            <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
                <button id="start" class="zm-btn zm-btn-primary">开始刷课</button>
                <button id="pause" class="zm-btn">暂停</button>
                <label class="zm-speed-label">视频倍速
                    <select id="zm-speed">
                        <option value="1">1x（默认）</option>
                        <option value="1.25">1.25x</option>
                        <option value="1.5">1.5x</option>
                        <option value="2">2x</option>
                        <option value="3">3x</option>
                    </select>
                </label>
            </div>
            <div class="zm-note">开始后保持页面打开，别同账号多开；停止请刷新页面。进度条实时同步章节 / 视频 / 答题进度；倍速默认 1x，部分课程 &gt;1 可能清空进度。</div>
        </div>
        <div class="zm-card">
            <div class="zm-card-title">运行日志</div>
            <div id="result"><div id="log"></div></div>
        </div>
        <div class="zm-card zm-quiz-card">
            <div class="zm-card-title">答题页面（实时）</div>
            <div id="iframe_content"><div class="zm-quiz-empty">进入章节测试后，题目页面会实时显示在这里，和左侧日志一起看</div></div>
        </div>
    </div>
    <div id="detail" style="display:none"></div>
    <div id="tra" style="display:none">Trying to do the best</div>
</div>
</body>
</html>`;
            aiCssInjected = false;
            aiCss();
            await sleep(100);
            // 日志组件（start() 通过 $w.logs 写日志）
            $w.logs = {
                addLog: function (str, color = "black") {
                    const nowTime = new Date(),
                        nowHour = (Array(2).join(0) + nowTime.getHours()).slice(-2),
                        nowMin = (Array(2).join(0) + nowTime.getMinutes()).slice(-2),
                        nowSec = (Array(2).join(0) + nowTime.getSeconds()).slice(-2),
                        logElement = $d.querySelector('#log'),
                        resultElement = $d.querySelector('#result'),
                        span = $d.createElement('span');
                    if (!logElement) return;
                    span.style.color = color;
                    span.style.display = "block";
                    span.innerHTML = `[${nowHour}:${nowMin}:${nowSec}] ${str}`;
                    logElement.appendChild(span);
                    if (resultElement) resultElement.scrollTop = resultElement.scrollHeight;
                    while (logElement.children.length > 600) logElement.removeChild(logElement.firstChild);
                },
                clear: function () {
                    const el = $d.querySelector('#log');
                    if (el) el.innerHTML = '';
                }
            };
            $w.chuangguan = false;
            $w.wait = false;
            $w.need = false;
            let cname = '';
            try { cname = decodeURIComponent($s['coursename'] || '') } catch (e) { cname = $s['coursename'] || ''; }
            const cnEl = $d.getElementById('courseName');
            if (cnEl) cnEl.textContent = cname || '课程学习';
            const logEl = $d.getElementById('log');
            if (logEl) logEl.innerHTML = '';
            bindAiForm($d.querySelector('.zm-page'));
            // 视频倍速（默认 1x，可自己选；保存到本地，下次自动带出）
            const speedSelect = $d.querySelector('#zm-speed');
            if (speedSelect) {
                const sv = String(beisu);
                if (![...speedSelect.options].some((o) => o.value === sv)) {
                    const o = $d.createElement('option');
                    o.value = sv; o.textContent = sv + 'x';
                    speedSelect.appendChild(o);
                }
                speedSelect.value = sv;
                speedSelect.addEventListener('change', () => {
                    const v = parseFloat(speedSelect.value) || 1;
                    beisu = v;
                    try { GM_setValue('beisu', v); } catch (e) { }
                    $w.logs.addLog('视频倍速已设为 ' + v + 'x（对尚未开始的视频生效）', 'green');
                });
            }
            const startButton = $d.querySelector('#start');
            const pauseButton = $d.querySelector('#pause');
            let started = false;
            const doStart = () => {
                if (started) return;
                started = true;
                const root = $d.querySelector('.zm-page');
                if (root && root._zmAiSave) root._zmAiSave();
                if (speedSelect) {
                    beisu = parseFloat(speedSelect.value) || 1;
                    try { GM_setValue('beisu', beisu); } catch (e) { }
                }
                startButton.textContent = '任务运行中';
                startButton.classList.add('zm-disabled');
                startButton.onclick = () => { $layer('如需停止任务，请刷新页面'); };
                $w.logs.addLog('开始查询任务', 'green');
                try {
                    start().catch((e) => {
                        console.error(e);
                        $w.logs.addLog('运行出错：' + ((e && e.message) || e), 'red');
                    });
                } catch (e) {
                    console.error(e);
                    $w.logs.addLog('运行出错：' + ((e && e.message) || e), 'red');
                }
            };
            startButton.onclick = doStart;
            pauseButton.onclick = () => {
                $w.wait = !$w.wait;
                pauseButton.textContent = $w.wait ? '继续' : '暂停';
                $w.logs.addLog($w.wait ? '已暂停：当前任务处理完后会停住，点「继续」恢复' : '已继续', $w.wait ? 'orange' : 'green');
            };
            $w.logs.addLog('脚本初始化成功，点击「开始刷课」', 'green');
            if (GM_getValue('autostart', false)) {
                GM_setValue('autostart', false);
                setTimeout(doStart, 500);
            }
        }
        async function start() {
            //如果用户给单个账号同时刷多门课（每个人都想这么做）就会被清空所有课程的进度，为了防止这种情况发生，添加检测，在刷视频时更新localstorage，触发其他页面的addEventListener
            let multipleTold = false
            $w.addEventListener('storage', (event) => {
                if (!multipleTold && event.key == $uid && event.newValue != courseId) {
                    $layer("每个账号同时只能刷一门课，单个账号同时刷多门课会导致所有刷的课被清空进度！")
                    multipleTold = true
                }
            })
            if ($d.querySelector("#tra").innerHTML != "Trying to do the best") {
                $layer("请关闭网页翻译功能，否则将无法查题<br>（将外语题翻译为中文会0分）")
            }
            while (1) {
                if (!$w.wait) {
                    break;
                }
                await sleep(500);
            }
            let zmTotalChapters = 0, zmCurChapter = 0, zmCurAttach = 0, zmAttachTotal = 1, zmSubPct = 0;
            let videoV = '2025-0725-1842'
            const classId = $s['clazzid'] || $s['classid'] || $s['classId'] || $s['classId'],
                courseId = $s['courseid'] || $s['courseId'],
                cpi = $s['cpi'],
                logs = $w.logs,
                $siteHost = $protocol + $w.location.host,
                audioPlayer = new Audio(audiofile),
                updateBar = (now) => {
                    try {
                        const clamp = (v) => Math.max(0, Math.min(100, Number(v) || 0));
                        zmSubPct = clamp(now);
                        let frac = 0;
                        if (zmTotalChapters > 0) {
                            if (zmCurChapter >= zmTotalChapters) frac = 1;
                            else frac = (zmCurChapter + (zmCurAttach + zmSubPct / 100) / Math.max(1, zmAttachTotal)) / zmTotalChapters;
                        }
                        const pct = Math.max(0, Math.min(100, Math.round(frac * 100)));
                        const bar = $d.getElementById("jdbar");
                        if (bar) {
                            bar.style.width = pct + "%";
                            bar.innerHTML = pct + "%";
                        }
                        const sbar = $d.getElementById("zmsubbar");
                        if (sbar) {
                            const sp = Math.round(zmSubPct);
                            sbar.style.width = sp + "%";
                            sbar.innerHTML = sp + "%";
                        }
                        const stxt = $d.getElementById("zm-subprogress-text");
                        if (stxt) stxt.textContent = Math.round(zmSubPct) + "%";
                        const txt = $d.getElementById("zm-progress-text");
                        if (txt) {
                            let t = pct + "%";
                            if (zmTotalChapters > 0) {
                                if (pct >= 100) t += " · 全部完成";
                                else {
                                    t += " · 第 " + Math.min(zmTotalChapters, zmCurChapter + 1) + "/" + zmTotalChapters + " 章";
                                    if (zmSubPct > 0) t += " · 当前任务 " + Math.round(zmSubPct) + "%";
                                }
                            }
                            txt.textContent = t;
                        }
                    } catch { }
                }
            try {
                GM_xmlhttpRequest({
                    method: 'GET',
                    url: $siteHost + '/ananas/ueditor/ueditor.parse.js?t=' + Math.round(new Date() / 1000),
                    data: 'string',
                    timeout: 3000,
                    onload(res) {
                        if (res.responseText) {
                            const regex = /modules\/video\/index\.html\?v=(\d{4}-\d{4}-\d{4})/m
                            const match = res.responseText.match(regex)
                            if (match) {
                                videoV = match[1]
                                // console.log(videoV)
                            } else {
                                console.log(res.responseText)
                            }
                        }
                    }
                })
            } catch (e) {
                console.log(e)
            }
            let $fid = getCookie('fid') || false
            if (!classId || !courseId) {
                alert('参数不全，请重新进入此页面');
                return;
            }
            const jkdata = GM_getValue('jkdata', {})
            const jk = !!jkdata[classId]
            jk && ($d.getElementById('courseName').innerHTML += '（已结课）')
            audioPlayer.loop = true;
            $w.audioPlayer = audioPlayer;
            $d.addEventListener('visibilitychange', function () {
                var c = 0;
                if ($d.hidden) {
                    audioPlayer.play();
                    var timer = setInterval(function () {
                        if (c) {
                            $d.title = '🙈挂机中';
                            c = 0;
                        } else {
                            $d.title = '🙉挂机中';
                            c = 1;
                        }
                        if (!$d.hidden) {
                            clearInterval(timer);
                            $d.title = '超星刷课工具';
                        }
                    }, 1300);
                } else {
                    audioPlayer.pause();
                }
            })
            $w.need = false;
            let pointList = [],
                pointNum = 0,
                detailUrl = $siteHost + '/mycourse/studentstudycourselist?courseId=' + courseId + '&clazzid=' + classId + '&mooc2=1',
                detailResult = await request({ 'url': detailUrl }),
                getEnc = (attDuration, attDurationEnc, videoFaceCaptureEnc, classId, uid, jobid, objectid, duration, beisu, dtoken, otherInfo, rt, dtype) => {
                    let isdrag = '3',
                        encData = [];
                    for (let playTime = 0; isdrag == '3'; playTime += Math.round(60 * beisu)) {
                        if (playTime >= duration) {
                            playTime = duration;
                            isdrag = '4';
                        }
                        let strEc = `[${classId}][${uid}][${jobid}][${objectid}][${playTime * 1000}][d_yHJ!$pdA~5][${duration * 1000}][0_${duration}]`,
                            enc = md5(strEc),
                            url = '/' + dtoken + '?clazzId=' + classId + '&playingTime=' + playTime + '&duration=' + duration + '&clipTime=0_' + duration + '&objectId=' + objectid + '&otherInfo=' + otherInfo + '&jobid=' + jobid + '&userid=' + uid + '&isdrag=' + isdrag + '&view=pc&enc=' + enc + '&rt=' + rt + '&videoFaceCaptureEnc=' + videoFaceCaptureEnc + '&dtype=' + dtype + '&_t=' + Date.now() + '&attDuration=' + attDuration + '&attDurationEnc=' + attDurationEnc;
                        encData.push([url, isdrag]);
                    }
                    return encData;
                };
            $d.getElementById('detail').innerHTML = detailResult.responseText;
            if (GM_getValue('doRenwu', false)) {
                logs.addLog('开始查询任务引擎');
                let renwuyinqing = `https://mobilelearn.chaoxing.com/v2/apis/active/getData?DB_STRATEGY=DEFAULT&courseId=${courseId}&classId=${classId}`,
                    renwu = await brequest({ 'url': renwuyinqing, 'timeout': 5000 });
                if (renwu) {
                    try {
                        for (let mission of renwu.data) {
                            try {
                                await sleep(200)
                                let encryTaskUserId = await new Promise((a, b) => {
                                    GM_xmlhttpRequest({
                                        method: "HEAD",
                                        url: `https://task.chaoxing.com/api/v1/middlePageApi/jumpStudyPlanList?taskId=${mission.id}&moocClassId=${classId}`,
                                        onload: function (response) {
                                            const url = new URL(response.finalUrl);
                                            const params = url.searchParams;
                                            const encryTaskUserId = params.get('encryTaskUserId')
                                            a(encryTaskUserId)
                                        },
                                        onerror: function (err) {
                                            a(false)
                                        }
                                    });
                                })
                                if (!encryTaskUserId) {
                                    continue
                                }
                                let messionDetial = await brequest({ 'url': `https://task.chaoxing.com/userStudyPlan/getUserStandard?encryTaskUserId=${encryTaskUserId}` })
                                if (!messionDetial) {
                                    continue
                                }
                                for (let missionDetail of messionDetial.data.userTaskQualifyDTO.planUserBOList) {
                                    try {
                                        if (missionDetail?.plan?.planType == 1 && missionDetail?.finish == 0 && missionDetail?.plan?.externalDataId) {
                                            await sleep(200)
                                            let chapterId = await new Promise((a, b) => {
                                                GM_xmlhttpRequest({
                                                    method: "GET",
                                                    url: `https://mooc2-ans.chaoxing.com/mooc2-ans/coursetopic/topicdetailsmiddle?taskEngine=true&courseid=${courseId}&clazzid=${classId}&cpi=${$s['cpi']}&topicid=${missionDetail.plan.externalDataId}&ut=s`,
                                                    onload: function (response) {
                                                        const url = new URL(response.finalUrl);
                                                        const params = url.searchParams;
                                                        const chapterId = params.get('chapterId')
                                                        a(chapterId)
                                                    },
                                                    onerror: function (err) {
                                                        a(false)
                                                    }
                                                });
                                            })
                                            if (!chapterId) {
                                                continue
                                            }
                                            pointList.push(chapterId)
                                        }
                                    } catch (e) {
                                        console.log(e)
                                    }
                                }
                            } catch (e) {
                                console.log(e)
                            }
                        }
                    } catch (e) {
                        logs.addLog('任务引擎解析错误');
                    }
                    if (pointList.length > 0) {
                        logs.addLog(`共有${pointList.length}个任务引擎知识点任务`);
                    }
                } else {
                    logs.addLog('任务引擎没有任务');
                }
            } else {
                await sleep(1000);
            }
            let divs = [...$d.getElementsByClassName('menulist-menu-title'), ...$d.getElementsByClassName('posCatalog_select'), ...$d.querySelectorAll('h5'), ...$d.querySelectorAll('h4'), ...$d.querySelectorAll('h3'), ...$d.querySelectorAll('h2')]//适配部分学校自建服务器
            for (let i = 0, l = divs.length; i < l; i++) {
                if (!divs[i].id || !divs[i].id.includes('cur') || !divs[i].innerHTML) {//适配部分学校自建服务器，非任务点标签跳过
                    continue
                }
                if (($w.chuangguan && !divs[i].innerHTML.includes('已完成')) || divs[i].innerHTML.includes('jobUnfinishCount')) {
                    pointList.push(divs[i].id.replace('cur', ''))
                }
            }
            if (GM_getValue('doNoMission', false)) {
                logs.addLog('您开启了“非任务点”功能，程序的运行时间可能比平时更长，请耐心等待', 'orange');
                let page = 0
                while (++page) {
                    let noMissionUrl = $siteHost.replace('mooc1.', 'stat2-ans.').replace('mooc.', 'stat2-ans.') + '/stat2/chapter-exam/s/tests/data?clazzid=' + classId + '&courseid=' + courseId + '&ut=s&page=' + page + '&pageSize=200'
                    try {
                        let noMissionResult = await request({ 'url': noMissionUrl }),
                            noMissionJson = JSON.parse(noMissionResult.responseText).data.results;
                        for (let i = 0; i < noMissionJson.length; i++) {
                            let s = noMissionJson[i];
                            if (s.isNonJob && !['已完成', '待批阅', '已保存'].includes(s.statusStr)) {
                                pointList.push(s.chapterId + '');
                            }
                        }
                        if (noMissionJson.length != 0) {
                            await sleep(700)
                            continue
                        } else {
                            break
                        }
                    } catch (e) {
                        console.log(e);
                        break
                    }
                }
            }
            pointList = Array.from(new Set(pointList));
            pointNum = pointList.length;
            zmTotalChapters = pointNum;
            zmCurChapter = 0; zmCurAttach = 0; zmAttachTotal = 1; zmSubPct = 0;
            updateBar(0);
            $d.getElementById('totalNum').innerHTML = $d.getElementById('leftNum').innerHTML = pointNum;
            if (pointNum < 1) {
                logs.addLog('该课程无可用任务点，请检查，或尝试重新登录（请勿在隐私/无痕页面运行）');
                return;
            }
            logs.addLog('共有' + pointNum + '个任务点');
            if ($w.chuangguan) {
                logs.addLog('闯关模式每个章节等待时间可能会稍长，请耐心等待', 'orange');
            }
            pointNum++;
            function* point() {
                for (let i = 0, l = pointList.length; i < l; i++) {
                    pointNum--;
                    $d.getElementById('leftNum').innerHTML = pointNum;
                    zmCurChapter = i; zmCurAttach = 0; zmAttachTotal = 1; zmSubPct = 0;
                    updateBar(0);
                    yield pointList[i];
                }
            }
            let getPoint = point()
            loopPoint:
            while (1) {
                let g = getPoint.next();
                if (g.done) {
                    zmCurChapter = zmTotalChapters; zmCurAttach = 0; zmAttachTotal = 1; zmSubPct = 0;
                    try { $d.getElementById('leftNum').innerHTML = '0'; } catch (e) { }
                    updateBar(0);
                    logs.addLog('所有任务已完成（如果您的课程并没有完成，请检查是否为闯关任务点，如果是，请刷新页面并点击“闯关模式”按钮进行刷课）');
                    if ($w.need) {
                        logs.addLog('将进行第二次循环');
                        start();
                    }
                    break;
                }
                let chapterId = g.value, page = 0;
                try {
                    let nowHour = new Date().getHours();
                    if (nowHour < 6 && !$w.told) {
                        $w.told = true;
                        $layer('夜间学习会导致学习进度被清空');
                    }
                } catch (e) { console.log(e); }
                if ($w.chuangguan) {
                    await request({ 'url': `/mooc-ans/mycourse/studentstudyAjax?courseId=${courseId}&clazzid=${classId}&chapterId=${chapterId}` });
                }
                while (1) {
                    try {
                        while (1) {
                            if (!$w.wait) {
                                break;
                            }
                            await sleep(500);
                        }
                        await sleep($n(1, 4));
                        let cardUrl = '/knowledge/cards?clazzid=' + classId + '&courseid=' + courseId + '&knowledgeid=' + chapterId + '&num=' + page + '&ut=s&cpi=' + cpi + '&v=20160407-1',
                            Referer = $siteHost + '/mycourse/studentstudy?chapterId=' + chapterId + '&courseId=' + courseId + '&clazzid=' + classId + '&cpi=' + cpi + '&enc=' + randomString() + '&mooc2=1&openc=' + randomString();
                        cardResult = await request({
                            'headers': {
                                'Referer': Referer
                            },
                            'url': cardUrl
                        });
                        page++;
                        if (!cardResult) {
                            continue loopPoint;
                        }
                        if (cardResult.responseText.includes('mArg = $mArg;')) {
                            await sleep(1);
                            continue loopPoint;
                        }
                        let mArgs = cardResult.responseText.match(/mArg([\x00-\x1F\x7F]|\s)*=([\x00-\x1F\x7F]|\s)*(.+);([\x00-\x1F\x7F]|\s)*}([\x00-\x1F\x7F]|\s)*catch\(e\)/);
                        if (!mArgs) {
                            if ($w.chuangguan) {
                                logs.addLog('无法获取章节内容，请检查上一章节是否已完成，是否有未提交的章节测试', 'red');
                            } else {
                                logs.addLog('无法获取章节内容，章节可能未开放', 'red');
                            }
                            continue loopPoint;
                        }
                        let mArg = mArgs[0].replace(/mArg([\x00-\x1F\x7F]|\s)*=([\x00-\x1F\x7F]|\s)*/, '').replace(/;([\x00-\x1F\x7F]|\s)*}([\x00-\x1F\x7F]|\s)*catch\(e\)/, ''),
                            mArgJson = JSON.parse(mArg),
                            reportUrl = mArgJson.defaults.reportUrl;
                        $fid = $fid || mArgJson.defaults['fid'] || '666'
                        if (!$uid || !/^[1-9]\d*$/.test(String($uid))) {
                            $uid = mArgJson.defaults['userid']
                        }
                        for (let i = 0, l = mArgJson.attachments.length; i < l; i++) {
                                let zmCurJob = null;
                            try {
                                while (1) {
                                    if (!$w.wait) {
                                        break;
                                    }
                                    await sleep(500);
                                }
                                let jobData = zmCurJob = mArgJson.attachments[i];
                                if (!jobData.job) {
                                    if (jobData.type == 'workid' && GM_getValue('doNoMission', false)) {
                                        console.log('有非任务点');
                                    } else {
                                        continue;
                                    }
                                } try {
                                    if (jobData.property.module == 'insertbook') {
                                        jobData.type = 'book';
                                        jobData.property.name = jobData.property.bookname;
                                    }
                                } catch (e) { }
                                if (jobData.isPassed === true || jobData.isPassed === 'true' || jobData.isPassed === 1 || jobData.isPassed === '1') {
                                    logs.addLog('任务点已完成，跳过：' + ((jobData.property && jobData.property.name) || jobData.type || '未命名任务'), 'gray');
                                    continue;
                                }
                                let nowBar, barr;
                                zmCurAttach = mArgJson.attachments.slice(0, i).filter(function (x) { return x && x.job && !(x.isPassed === true || x.isPassed === 'true' || x.isPassed === 1 || x.isPassed === '1'); }).length;
                                zmAttachTotal = mArgJson.attachments.filter(function (x) { return x && x.job && !(x.isPassed === true || x.isPassed === 'true' || x.isPassed === 1 || x.isPassed === '1'); }).length || 1;
                                zmSubPct = 0;
                                updateBar(0);
                                loopType:
                                switch (jobData.type) {
                                    case 'video':
                                        if (!GM_getValue('doVideo', false)) {
                                            logs.addLog('跳过任务：' + jobData.property.name, 'red');
                                            break;
                                        }
                                        if (!jobData.property || !jobData.property.objectid) {
                                            logs.addLog('视频任务信息不完整（缺少 property/objectid）：' + JSON.stringify(jobData || {}).slice(0, 260), 'red');
                                            break loopType;
                                        }
                                        let videoFaceCaptureEnc = jobData.videoFaceCaptureEnc || '',
                                            attDurationEnc = jobData.attDurationEnc || '',
                                            attDuration = jobData.attDuration || '0',
                                            statusUrl = '/ananas/status/' + jobData.property.objectid + '?k=' +
                                                $fid + '&flag=normal&_dc=' + String(Math.round(new Date())),
                                            videoInfoResult = await request({
                                                'headers': {
                                                    'Referer': $protocol + $w.location.host + '/ananas/modules/video/index.html?v=' + videoV
                                                },
                                                'url': statusUrl
                                            }),
                                            doubleSpeed = jobData.property.doublespeed || 0,
                                            fastforward = jobData.property.fastforward || "false",
                                            allowBs = false
                                        if (!videoInfoResult) {
                                            logs.addLog('获取视频信息失败，跳过此任务：' + jobData.property.name, 'red');
                                            break loopType;
                                        }
                                        if (doubleSpeed == 1 || fastforward === "false") {
                                            allowBs = true
                                        }
                                        let videojs_id = String(parseInt($n(1000, 9999))),
                                            videoInfo = (function () {
                                            try { return JSON.parse(videoInfoResult.responseText); }
                                            catch (e) {
                                                logs.addLog('视频信息解析失败：' + ((jobData.property && jobData.property.name) || '') + '；HTTP ' + (videoInfoResult.status || '?') + '；返回：' + String(videoInfoResult.responseText || '').replace(/\s+/g, ' ').slice(0, 200), 'red');
                                                return { __zmParseError: true };
                                            }
                                        })();
                                        if (videoInfo.__zmParseError) {
                                            break loopType;
                                        }
                                        if (videoInfo.status != "success") {
                                            logs.addLog('视频还没有准备好，跳过此任务：' + jobData.property.name, 'red');
                                            break loopType;
                                        }
                                        if (!videoInfo.duration) {//老师上传的视频长度小于1秒，就会出现此问题
                                            logs.addLog('异常视频，无法完成：' + jobData.property.name, 'red');
                                            break loopType;
                                        }
                                        logs.addLog('开始刷视频：' + jobData.property.name)
                                        let dtype = 'Video'
                                        if (jobData.property.module.includes('audio') || jobData.property.module.includes('voice')) {
                                            dtype = 'Audio'
                                        }
                                        let videoDatas = getEnc(attDuration, attDurationEnc, videoFaceCaptureEnc, classId, $uid, jobData.jobid, videoInfo.objectid, videoInfo.duration, beisu, videoInfo.dtoken, jobData.otherInfo, jobData.property.rt || '0.9', dtype),
                                            errTimes = 0,
                                            hasErr = false,
                                            min = 0,
                                            totalMin = parseFloat((videoInfo.duration / 60).toFixed(2));
                                        let zmLastVt = 0, zmLastReportAt = Date.now();
                                        if (是否启用后台服务器 == '1') {
                                            let pushData = {
                                                'uid': $uid,
                                                'name': jobData.property.name,
                                                'jobId': jobData.jobid,
                                                'list': []
                                            };
                                            for (let i = 0, l = videoDatas.length; i < l; i++) {
                                                let url = videoDatas[i][0],
                                                    sendUrl = reportUrl + url;
                                                pushData.list.push(sendUrl);
                                            }
                                            let result = await brequest(
                                                {
                                                    'url': 'http://' + 服务器地址 + ':' + 端口 + '/add',
                                                    'method': 'post',
                                                    'data': JSON.stringify(pushData),
                                                    'headers': {
                                                        "Content-Type": "application/json"
                                                    }
                                                }
                                            );
                                            if (result.status == '1') {
                                                logs.addLog('已提交后台任务：' + jobData.property.name, 'blue');
                                                await sleep(3000);
                                                break loopType;
                                            } else {
                                                logs.addLog('后台服务连接失败，请检查是否启动' + jobData.property.name, 'blue');
                                            }
                                        }
                                        updateBar(0);
                                        nowBar = 0;
                                        barr = null;
                                        $d.cookie = 'videojs_id=' + videojs_id + ';path=/';
                                        for (let i = 0, l = videoDatas.length; i < l; i++) {
                                            if (!hasErr) {
                                                errTimes = 0
                                            }
                                            while (1) {
                                                if (!$w.wait) {
                                                    break;
                                                }
                                                await sleep(500);
                                            }
                                            let url = videoDatas[i][0],
                                                isdrag = videoDatas[i][1],
                                                sendUrl = reportUrl + url;
                                            watchResult = await request({
                                                headers: {
                                                    'Referer': $protocol + $w.location.host + '/ananas/modules/video/index.html?v=' + videoV,
                                                    'Sec-Fetch-Site': 'same-origin'
                                                },
                                                url: sendUrl
                                            })
                                            localStorage.setItem($uid, courseId)
                                            if (!watchResult) {
                                                if (errTimes > 2) {
                                                    logs.addLog('上传视频进度失败超过三次，跳过此任务：' + jobData.property.name, 'red');
                                                    clearInterval(barr);
                                                    break loopType;
                                                }
                                                errTimes++;
                                                logs.addLog('上传视频进度失败，将再次重试' + String(3 - errTimes) + '次', 'red')
                                                if (!hasErr) {
                                                    i > 0 && i--
                                                }
                                                await sleep(3000)
                                                hasErr = true
                                                continue
                                            } else if (watchResult.status != '200') {
                                                if (jk) {
                                                    logs.addLog('该课程已结课，视频任务无法完成', 'red');
                                                    clearInterval(barr);
                                                    break loopType;
                                                }
                                                if (errTimes > 2) {
                                                    logs.addLog('上传视频进度失败超过三次，跳过此任务：' + jobData.property.name, 'red');
                                                    clearInterval(barr);
                                                    break loopType;
                                                }
                                                errTimes++;
                                                logs.addLog('超星返回错误信息，将再次重试' + String(3 - errTimes) + '次', 'red')
                                                if (!hasErr) {
                                                    i > 0 && i--
                                                }
                                                await sleep(3000)
                                                hasErr = true
                                                continue
                                            }
                                            hasErr = false
                                            let watchResultJson = JSON.parse(watchResult.responseText);
                                            try {
                                                let vt = Number((url.match(/[?&]playingTime=(\d+)/) || [])[1] || 0);
                                                let vp = videoInfo.duration ? Math.min(100, Math.round(vt / videoInfo.duration * 100)) : Math.round((i + 1) / videoDatas.length * 100);
                                                zmLastVt = vt;
                                                zmLastReportAt = Date.now();
                                                updateBar(vp);
                                            } catch (e) { }
                                            if (watchResultJson.isPassed) {
                                                updateBar(100);
                                                logs.addLog('视频任务完成：' + jobData.property.name, 'green');
                                                clearInterval(barr);
                                                break loopType;
                                            } else if (isdrag == '4') {
                                                logs.addLog('视频已观看完毕，但视频任务未完成：' + jobData.property.name, 'red');
                                                clearInterval(barr);
                                                break loopType;
                                            } else {
                                                if (beisu > 1) {
                                                    if (allowBs) {
                                                        if (beisu > 2) {
                                                            logs.addLog('此视频允许倍速播放，但倍速大于2，任务可能无法完成，当前倍速为' + String(beisu) + '倍', 'red');
                                                        }
                                                    } else {
                                                        logs.addLog('此视频不允许倍速播放，开启倍速会被清空进度或无法完成，当前倍速为' + String(beisu) + '倍', 'red');
                                                    }
                                                }
                                                let left = Math.ceil(totalMin / beisu - min)
                                                if (left < -1) {
                                                    logs.addLog('视频已观看完毕，但视频任务未完成：' + jobData.property.name, 'red');
                                                    clearInterval(barr);
                                                    break loopType;
                                                }
                                                logs.addLog('视频已观看' + String(Math.floor(min * beisu)) + '分钟，剩余大约' + left + '分钟' + (beisu > 1 ? '，倍速：' + String(beisu) + '倍' : ''));
                                            }
                                            min++;
                                            try {
                                                let today = new Date(),
                                                    todayStr = today.getFullYear() + 'd' + today.getMonth() + 'd' + today.getDate(),
                                                    timelong = GM_getValue('timelong', {});
                                                timelong.$uid = undefined;
                                                if (timelong['u' + $uid] == undefined || timelong['u' + $uid].today != todayStr) {
                                                    timelong['u' + $uid] = {
                                                        'time': 0,
                                                        'today': todayStr,
                                                        'studyDetail': {}
                                                    };
                                                } else {
                                                    timelong['u' + $uid].time++;
                                                }
                                                timelong['u' + $uid].studyDetail['c' + courseId] = Math.round(new Date() / 1000)
                                                GM_setValue('timelong', timelong);
                                                if (timelong['u' + $uid].time / 60 >= 18) {
                                                    if (!$w.timeTold) {
                                                        $layer('您今日学习时间过长，继续学习会清除进度');
                                                    }
                                                    $w.timeTold = true;
                                                }
                                            } catch (e) { console.log(e); }
                                            for (let zmWaitTick = 0; zmWaitTick < 60; zmWaitTick += 10) {
                                            await sleep(10000);
                                            try {
                                                let zmElapsed = (Date.now() - zmLastReportAt) / 1000;
                                                let zmEstVt = Math.min(videoInfo.duration, zmLastVt + zmElapsed * beisu);
                                                updateBar(Math.min(100, Math.round(zmEstVt / videoInfo.duration * 100)));
                                            } catch (e) { }
                                        }
                                        }
                                    case 'document':
                                        if (!GM_getValue('doDocument', false)) {
                                            logs.addLog('跳过任务：' + jobData.property.name, 'red');
                                            break;
                                        }
                                        logs.addLog('开始文档任务：' + jobData.property.name);
                                        await sleep(5000);
                                        let doDocumentResult = await request({
                                            'url': '/ananas/job/document?jobid=' + jobData.jobid +
                                                '&knowledgeid=' + chapterId + '&courseid=' + courseId + '&clazzid=' + classId + '&jtoken=' + jobData.jtoken
                                        });
                                        if (!doDocumentResult) {
                                            logs.addLog('阅读文档失败：' + jobData.property.name, 'red');
                                            break;
                                        }
                                        try {
                                            let doDocumentJson = JSON.parse(doDocumentResult.responseText);
                                            if (doDocumentJson.status) {
                                                updateBar(100);
                                                logs.addLog('文档任务完成：' + jobData.property.name, 'green');
                                                break;
                                            } else {
                                                if (jk) {
                                                    logs.addLog('该课程已结课，文档任务无法完成', 'red');
                                                } else {
                                                    logs.addLog('文档任务失败：' + jobData.property.name, 'red');
                                                }
                                                break;
                                            }
                                        } catch (e) {
                                            logs.addLog('解析文档内容失败：' + jobData.property.name, 'red');
                                            break;
                                        }
                                    case 'workid':
                                        if (!GM_getValue('doWork', false)) {
                                            logs.addLog('跳过任务：' + jobData.property.title, 'red');
                                            break;
                                        }
                                        let workid, jobid, noMission, workPageUrl;
                                        try {
                                            workid = jobData.jobid.replace('work-', '');
                                        } catch { }
                                        if (!workid) {
                                            if (GM_getValue('doNoMission', false)) {
                                                noMission = true;
                                            }
                                            try {
                                                workid = jobData.property.workid;
                                            } catch { }
                                        }
                                        if (!workid) {
                                            try {
                                                workid = jobData.property._jobid.replace('work-', '');
                                            } catch { }
                                        }
                                        try {
                                            jobid = jobData.jobid;
                                        } catch { }
                                        if (!jobid) {
                                            try {
                                                jobid = jobData.property._jobid;
                                            } catch { }
                                        }
                                        if (!jobid) {
                                            try {
                                                jobid = 'work-' + jobData.property.workid;
                                            } catch { }
                                        }
                                        if (noMission) {
                                            workPageUrl = '/mooc-ans/work/phone/work?workId=' + workid + '&courseId=' + courseId + '&clazzId=' + classId + '&knowledgeId=' + chapterId + '&jobId=&enc=' + jobData.enc;
                                        } else {
                                            workPageUrl = '/work/phone/work?workId=' + workid + '&courseId=' + courseId + '&clazzId=' + classId + '&knowledgeId=' + chapterId + '&jobId=' + jobid + '&enc=' + jobData.enc;
                                        }
                                        let workPageResult = await request({
                                            'url': workPageUrl,
                                            'headers': {
                                                'User-Agent': 'Mozilla/5.0 (Linux; Android 11.0.1; ASUS_I005DA Build/LMY48Z; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/52.0.2743.100 Mobile Safari/537.36 com.chaoxing.mobile/ChaoXingStudy_6_3.2_android_phone_205_1 (ASUS_I005DA; Android 11.0.1; zh_CN)_-351523749 Edg/122.0.0.0'
                                            },
                                        })
                                        if (!workPageResult.responseText.includes('submitData()')) {
                                            console.log('跳过已答测试')
                                            break
                                        }
                                        if (!(workPageResult && workPageResult.status == 200 && workPageResult.responseText.includes('<title>章节</title>'))) {
                                            logs.addLog('获取章节测试失败：' + jobData.property.title, 'red');
                                            break
                                        }
                                        const originalSetAttribute = HTMLElement.prototype.setAttribute;
                                        // 部分校园网会劫持setAttribute方法，恢复初始
                                        HTMLElement.prototype.setAttribute = function (name, value) {
                                            return originalSetAttribute.call(this, name, value);
                                        }
                                        let iframe = $d.createElement('iframe');
                                        iframe.setAttribute('translate', 'no')
                                        iframe.setAttribute('frameborder', '0')
                                        iframe.setAttribute('scrolling', 'auto')
                                        iframe.setAttribute('style', 'width: 100%;height: 100%;border: 0;')
                                        let srcdoc = workPageResult.responseText.replaceAll(/alert\(/ig, 'console.log(').replaceAll(/confirm\((.*?)\)/ig, 'true').replaceAll('ua = "pc"', 'ua = "app"').replaceAll(/<br>/ig, '').replaceAll(/<\/br>/ig, '')
                                        iframe.setAttribute('srcdoc', srcdoc)
                                        let iframe_content = $d.querySelector('#iframe_content')
                                        iframe_content.innerHTML = ''
                                        iframe_content.appendChild(iframe)
                                        try { iframe_content.scrollIntoView({ block: 'nearest' }); } catch (e) { }
                                        await checkIframe(iframe)
                                        let $p = iframe.contentDocument,
                                            $pw = iframe.contentWindow,
                                            wIdE = $p.getElementById('oldWorkId') || $p.getElementById('workLibraryId');
                                        if (!wIdE) {
                                            logs.addLog('获取章节测试错误：' + jobData.property.title, 'red');
                                            break;
                                        }
                                        let questionList = [],
                                            questionsElement = $p.getElementsByClassName('Py-mian1'),
                                            questionNum = questionsElement.length,
                                            abledQuestionNum = 0,
                                            checkedQuestionNum = 0,
                                            wid = wIdE.value,
                                            optionElements = $p.getElementsByClassName('clearfix'),
                                            lis = $p.getElementsByTagName('li'),
                                            optionLis = [],
                                            answerInputs = $p.getElementsByClassName('answerInput');
                                        if (!questionsElement.length) {
                                            logs.addLog('无题：' + jobData.property.title, 'red');
                                            break;
                                        }
                                        for (let i = 0, l = optionElements.length; i < l; i++) {
                                            try {
                                                optionElements[i].setAttribute('class', 'clearfix');
                                            } catch (e) { console.log(e); }
                                        }
                                        for (let i = 0, l = lis.length; i < l; i++) {
                                            try {
                                                if (lis[i].getAttribute('id-param')) {
                                                    optionLis.push(lis[i]);
                                                }
                                            } catch (e) { console.log(e); }
                                        }
                                        for (let i = 0, l = answerInputs.length; i < l; i++) {
                                            try {
                                                answerInputs[i].value = '';
                                            } catch (e) { console.log(e); }
                                        }
                                        for (let i = 0; i < questionNum; i++) {
                                            try {
                                                let questionElement = questionsElement[i],
                                                    inputElements = questionElement.querySelectorAll('input'),
                                                    questionId = '0',
                                                    typeN = '666',
                                                    question = questionElement.getElementsByClassName('Py-m1-title fs16')[0].innerHTML,
                                                    tiankongsize = 0,
                                                    tiankongNew = false//是否为新版填空
                                                question = handleImgs(question).replace(/(<([^>]+)>)/ig, '').replace(/[0-9]{1,3}\.\[(.*?)\]/ig, '').replaceAll('\n', '').replace(/^([\x00-\x1F\x7F]|\s)+/ig, '').replace(/([\x00-\x1F\x7F]|\s)+$/ig, '');
                                                for (let z = 0, k = inputElements.length; z < k; z++) {
                                                    try {
                                                        let id = inputElements[z].id
                                                        let name = inputElements[z].getAttribute('name')
                                                        if (name && name.includes('tiankongsize') && inputElements[z].value) {
                                                            tiankongsize = inputElements[z].value
                                                        }
                                                        if (id.includes('answer')) {
                                                            if (id.includes('answertype')) {
                                                                typeN = inputElements[z].value
                                                                if (/^answertype\d+/.test(id)) {
                                                                    questionId = id.replace('answertype', 'answer')
                                                                }
                                                            } else {
                                                                if (/answer(s)?\d+/.test(id)) {
                                                                    questionId = id.replace('answers', 'answer')
                                                                }
                                                            }
                                                        }
                                                    } catch (e) {
                                                        console.log(e);
                                                        continue;
                                                    }
                                                }
                                                if (questionId == '0' || question == '') {
                                                    console.log('无法获取题目信息')
                                                    continue;
                                                }
                                                if (!['0', '1', '2', '3'].includes(typeN)) {
                                                    console.log('不是可作答题型')
                                                    continue;
                                                }
                                                let type = {
                                                    '0': '单选题',
                                                    '1': '多选题',
                                                    '2': '填空题',
                                                    '3': '判断题'
                                                }[typeN];
                                                let optionList = {
                                                    length: 0
                                                }
                                                let inputList = []
                                                if (['单选题', '多选题'].includes(type)) {
                                                    let answersElements = questionElement.getElementsByClassName('answerList')[0].getElementsByTagName(
                                                        'li');
                                                    for (let x = 0, j = answersElements.length; x < j; x++) {
                                                        let optionE = answersElements[x],
                                                            optionEm = optionE.querySelector('em'),
                                                            optionTextE = beforeTrim(optionE.innerHTML.replace(/(^([\x00-\x1F\x7F]|\s)*)|(([\x00-\x1F\x7F]|\s)*$)/g, "")),
                                                            optionText = optionTextE.slice(1).replace(/(^([\x00-\x1F\x7F]|\s)*)|(([\x00-\x1F\x7F]|\s)*$)/g, ""),
                                                            optionValue = optionEm ? optionEm.getAttribute('id-param') : optionTextE.slice(0, 1);
                                                        if (optionText == '') {
                                                            break;
                                                        }
                                                        optionList[optionText] = optionValue
                                                        optionList.length++
                                                    }
                                                    if (answersElements.length != optionList.length) {
                                                        continue
                                                    }
                                                } else if (type == '判断题') {
                                                    optionList = { '对': 'A', '错': 'B' }
                                                } else {//填空题
                                                    inputList = questionElement.querySelectorAll('input.answerInput')
                                                    if (!inputList || inputList.length < 1) {//旧版填空答题
                                                        tiankongNew = true
                                                        inputList = []
                                                        if (tiankongsize == 0) {//旧版无法找到，并且新版也无
                                                            logs.addLog('无法找到填空题信息：', 'red');
                                                            continue
                                                        } else {
                                                            let iframes = questionElement.querySelectorAll('iframe[id^="ueditor_"]');
                                                            for (let iframe of iframes) {
                                                                if (iframe) {
                                                                    let d = iframe.contentDocument || iframe.contentWindow.document
                                                                    if (d) {
                                                                        let p = d.querySelector('p')
                                                                        if (p) {
                                                                            inputList.push(p)
                                                                        }
                                                                    }
                                                                }
                                                            }
                                                        }
                                                    }
                                                    if (inputList.lengh == 0 || inputList.length != tiankongsize) {
                                                        console.log(inputList)
                                                        console.log(tiankongsize)
                                                        logs.addLog('填空选项不匹配：', 'red');
                                                        continue
                                                    }
                                                }
                                                questionList.push({
                                                    question,
                                                    type,
                                                    'questionid': questionId,
                                                    'options': optionList,
                                                    inputList,
                                                    tiankongsize,
                                                    tiankongNew
                                                });
                                                abledQuestionNum++;
                                            } catch (e) { console.log(e); }
                                        }
                                        if (!abledQuestionNum) {
                                            logs.addLog('该章节测试无可用题目：' + jobData.property.title, 'red');
                                            break;
                                        }
                                        logs.addLog('开始做章节测试：' + jobData.property.title);
                                        let sleeptime = $n(2, 4);
                                        for (let i = 0, l = questionList.length; i < l; i++) {
                                            try {
                                                await sleep(sleeptime);
                                                try {
                                                    const _qEl = $p.getElementById(questionList[i].questionid);
                                                    const _box = _qEl && _qEl.closest ? _qEl.closest('.Py-mian1') : null;
                                                    if (_box && _box.scrollIntoView) _box.scrollIntoView({ block: 'nearest' });
                                                } catch (e) { }
                                                let questionArray = questionList[i],
                                                    inputs = [...questionArray.inputList],
                                                    tm = questionArray.question,
                                                    type = questionArray.type,
                                                    options = questionArray.options,
                                                    optiont = {},
                                                    optionsList = Object.keys(options).filter(e => {
                                                        return e !== 'length';
                                                    }),
                                                    optionsJsonText = encodeURIComponent(JSON.stringify(optionsList)),
                                                    panduans = ['正确', '对', '错误', '错'],
                                                    xbp = false,
                                                    types;
                                                for (let e in options) {
                                                    optiont[beforeTrim(e).replaceAll(/([\x00-\x1F\x7F]|\s)*/g, '')] = options[e];
                                                }
                                                options = optiont;
                                                if (type != '判断题' && optionsList.length == 2 && panduans.includes(optionsList[0]) && panduans.includes(optionsList[1])) {
                                                    // 某些判断题会以选择题的形式出现，虽然在页面上题型确实是选择题，但经过实测，这类题通常是判断题
                                                    xbp = true
                                                    types = '3'
                                                } else {
                                                    types = {
                                                        '单选题': '0',
                                                        '多选题': '1',
                                                        '填空题': '2',
                                                        '判断题': '3'
                                                    }[type]
                                                }
                                                let ai = '0'
                                                if (GM_getValue('doAI', false)) {
                                                    ai = '1'
                                                }
                                                let answernum = inputs.length || '',
                                                    questionid = questionArray.questionid,
                                                    tkReady = false,
                                                    starttime = Date.now(),
                                                    tkResultJson = await brequest({
                                                        method: 'post',
                                                        headers: {
                                                            "Content-Type": "application/x-www-form-urlencoded"
                                                        },
                                                        data: 'tm=' + encodeURIComponent(decodeHtmlEntities(tm).replace(/(^([\x00-\x1F\x7F]|\s)*)|(([\x00-\x1F\x7F]|\s)*$)/g, '')) + '&type=' + types + '&wid=' + wid + '&answernum=' + answernum + '&cid=' + courseId + '&options=' + optionsJsonText + '&ai=' + ai + '&coursename=' + $s['coursename'],
                                                        url: host + 'api/query?token=' + (getTkToken()) + '&version=' + $version,
                                                        "timeout": 2e4
                                                    });
                                                sleeptime = $n(2, 4) - Date.now() + starttime;
                                                sleeptime <= 0 && (sleeptime = 100)
                                                if (!tkResultJson) {
                                                    logs.addLog('未找到答案：' + tm);
                                                    continue;
                                                }
                                                try {
                                                    tkLeft(tkResultJson.left, getTkToken());
                                                    if (tkResultJson.code != 1) {
                                                        if (tkResultJson.msg) {
                                                            logs.addLog('AI 答题失败：' + tkResultJson.msg, 'red');
                                                            continue
                                                        }
                                                    } else if (tkResultJson.data) {
                                                        tkReady = tkResultJson.data;
                                                    }
                                                    if (tkResultJson.left < 1) {
                                                        $d.getElementById('doWork').setAttribute('class', 'btn btn-light');
                                                        $w.logs.addLog('将不会处理章节测试任务', 'red');
                                                        GM_setValue('doWork', false);
                                                    }
                                                } catch (e) {
                                                    console.log(e);
                                                }
                                                if (!tkReady) {
                                                    logs.addLog('无答案：' + tm);
                                                    continue;
                                                }
                                                let tkRightAnswer = trim(tkReady).replaceAll(/([\x00-\x1F\x7F]|\s)/g, '')
                                                if (xbp) {
                                                    let panDuanResult = panDuan(tkRightAnswer)
                                                    tkRightAnswer = optionsList[1]
                                                    if (panDuanResult == 'r') {
                                                        tkRightAnswer = optionsList[0]
                                                    }
                                                }
                                                if (type == '判断题') {
                                                    tkRightAnswer = tkRightAnswer.replaceAll(/([\x00-\x1F\x7F]|\s)/g, '');
                                                    pdresult = panDuan(tkRightAnswer);
                                                    if (pdresult === 'r') {
                                                        tkRightAnswer = '对';
                                                    } else if (pdresult === 'w') {
                                                        tkRightAnswer = '错';
                                                    }
                                                }
                                                let answerMsg = tm + '：' + tkRightAnswer
                                                if (tkResultJson.msg == 'ai') {
                                                    answerMsg = '[AI] ' + answerMsg
                                                }
                                                logs.addLog(answerMsg);
                                                let hasAnswer = false;
                                                if (type != '填空题') {
                                                    for (let o in options) {
                                                        if (o == 'length') {
                                                            continue;
                                                        }
                                                        let oo = o
                                                        o = trim(o).replaceAll(/([\x00-\x1F\x7F]|\s)+/ig, '');
                                                        function fuckMe() {
                                                            for (let j = 0, a = optionLis.length; j < a; j++) {
                                                                let nowO = optionLis[j];
                                                                if (nowO.getAttribute('id-param') == questionid.replace('answer', '').replace('s', '')) {
                                                                    let nowEm = nowO.querySelector('em');
                                                                    if (nowEm) {
                                                                        if (type == '判断题' && nowEm.innerHTML == options[oo]) {
                                                                            $p.getElementById(questionid).value = { 'A': 'true', 'B': 'false' }[options[o]];
                                                                            nowO.setAttribute('class', 'clearfix cur');
                                                                            hasAnswer = true;
                                                                        } else if (nowEm.getAttribute('id-param') == options[oo]) {
                                                                            if (type == '单选题') {
                                                                                $p.getElementById(questionid).value = options[oo];
                                                                            } else {
                                                                                let ovalue = $p.getElementsByName(questionid)[0].value;
                                                                                ovalue += options[oo];
                                                                                $p.getElementsByName(questionid)[0].value = $ascii(ovalue);
                                                                            }
                                                                            nowO.setAttribute('class', 'clearfix cur');
                                                                            hasAnswer = true;
                                                                        }
                                                                    }
                                                                }
                                                            }
                                                        }
                                                        if (o == tkRightAnswer) {
                                                            fuckMe()
                                                            if (type == '单选题') {
                                                                break//1年前写的15层if，再加一层function来修复出现的新问题，单选题的选项完全匹配时停止后续判断，防止选项过于判断包含导致答案正确但是选择错误
                                                            }
                                                        } else if (o.includes(tkRightAnswer) || tkRightAnswer.includes(o)) {
                                                            fuckMe()
                                                        }
                                                    }
                                                } else {
                                                    if (!tkRightAnswer.includes('<img')) {
                                                        let answers = tkRightAnswer.split('#!#')
                                                        if (answers.length == inputs.length) {
                                                            answers.forEach((a, b) => {
                                                                if (questionArray.tiankongNew) {//新版
                                                                    inputs[b].innerText = a
                                                                } else {
                                                                    inputs[b].value = a
                                                                }
                                                            })
                                                            hasAnswer = true;
                                                        }
                                                    }
                                                }
                                                hasAnswer && (checkedQuestionNum++);
                                                try { updateBar(Math.round((i + 1) / questionList.length * 100)); } catch (e) { }
                                            } catch (e) { console.log(e); }
                                        }
                                        let score = checkedQuestionNum / questionNum * 100;
                                        await sleep($n(2, 4));
                                        if (score >= vgqtlv && !!GM_getValue('autoSubmit', 1)) {
                                            logs.addLog('正确率达标，自动提交');
                                            $pw.toadd();
                                            $pw.submitAction();
                                        } else if (score > 0) {
                                            logs.addLog(['未设置自动提交', '正确率不达标：' + String(Math.floor(score)) + '分'][GM_getValue('autoSubmit', 1) + 0] + '，自动保存');
                                            $pw.noSubmit();
                                        } else {
                                            logs.addLog('一道题都没查出来，跳过');
                                        }
                                        updateBar(100);
                                        await sleep($n(2, 4));
                                        break;
                                    case 'book':
                                        if (!GM_getValue('doDocument', false)) {
                                            logs.addLog('跳过任务：' + jobData.property.name, 'red');
                                            break;
                                        }
                                        logs.addLog('开始图书任务：' + jobData.property.name);
                                        await sleep(5000);
                                        let bookResult = await request({
                                            'url': '/ananas/job?jobid=' + jobData.jobid +
                                                '&knowledgeid=' + chapterId + '&courseid=' + courseId + '&clazzid=' + classId + '&jtoken=' + jobData.jtoken
                                        });
                                        if (!bookResult) {
                                            logs.addLog('阅读图书失败：' + jobData.property.name, 'red');
                                            break;
                                        }
                                        try {
                                            let doDocumentJson = JSON.parse(bookResult.responseText);
                                            if (doDocumentJson.status) {
                                                logs.addLog('图书任务完成：' + jobData.property.name, 'green');
                                                break;
                                            } else {
                                                logs.addLog('图书任务失败：' + jobData.property.name, 'red');
                                                break;
                                            }
                                        } catch (e) {
                                            logs.addLog('解析图书内容失败：' + jobData.property.name, 'red');
                                            break;
                                        }
                                    case 'hyperlink':
                                        if (!GM_getValue('doDocument', false)) {
                                            logs.addLog('跳过任务：' + jobData.property.title, 'red');
                                            break;
                                        }
                                        logs.addLog('开始链接任务：' + jobData.property.title);
                                        await sleep(2000);
                                        let linkResult = await request({
                                            'url': '/ananas/job/hyperlink?jobid=' + jobData.jobid +
                                                '&knowledgeid=' + chapterId + '&courseid=' + courseId + '&clazzid=' + classId + '&jtoken=' + jobData.jtoken
                                        });
                                        if (!linkResult) {
                                            logs.addLog('阅读链接失败：' + jobData.property.title, 'red');
                                            break;
                                        }
                                        try {
                                            let doLinkJson = JSON.parse(linkResult.responseText);
                                            if (doLinkJson.status) {
                                                logs.addLog('链接任务完成：' + jobData.property.title, 'green');
                                                break;
                                            } else {
                                                logs.addLog('链接任务失败：' + jobData.property.title, 'red');
                                                break;
                                            }
                                        } catch (e) {
                                            logs.addLog('解析链接内容失败：' + jobData.property.title, 'red');
                                            break;
                                        }
                                    case 'live':
                                        if (!GM_getValue('doLive', false)) {
                                            logs.addLog('跳过直播任务：' + jobData.property.title, 'red');
                                            break;
                                        }
                                        logs.addLog('开始直播任务：' + jobData.property.title)
                                        let oldLiveId = liveId = jobData.property['liveId']
                                        if (liveId.toString().length < 16) {
                                            let newIdResult = await request({
                                                'url': '/ananas/live/getnewliveid?oliveid=' + liveId,
                                            })
                                            if (!newIdResult) {
                                                logs.addLog('获取直播信息失败', 'red');
                                                break;
                                            }
                                            newIdResult = JSON.parse(newIdResult.responseText.replaceAll('\'', '"'));
                                            if (!newIdResult.newLiveId) {
                                                logs.addLog('获取直播信息失败，请联系作者反馈', 'red');
                                                break;
                                            }
                                            liveId = newIdResult.newLiveId
                                        }
                                        let liveUrl = $protocol + $w.location.host + '/ananas/live/liveinfo?liveid=' + liveId + '&userid=' + $uid + '&clazzid=' + classId + '&knowledgeid=' + chapterId + '&courseid=' + courseId + '&jobid=' + jobData.jobid + '&ut=s',
                                            liveInfo = await request({
                                                'url': liveUrl
                                            }),
                                            rt = jobData.property.rt ? parseFloat(jobData.property['rt']) : 0.9;
                                        if (!liveInfo) {
                                            logs.addLog('获取直播信息失败，请联系作者反馈', 'red');
                                            break;
                                        }
                                        liveInfo = JSON.parse(liveInfo.responseText);
                                        let liveStatus = liveInfo['temp']['data']['liveStatus'],
                                            ifReview = liveInfo['temp']['data']['ifReview'];
                                        if (liveStatus == 4 && ifReview == 1) {
                                            logs.addLog('直播不允许回看，无法完成', 'orange');
                                            break;
                                        }
                                        let href = $protocol + "zhibo.chaoxing.com/" + liveId + "?courseId=" + courseId + "&classId=" + classId + "&knowledgeId=" + chapterId
                                            + "&jobId=" + jobData.jobid + "&userId=" + $uid + "&rt=" + rt + "&livesetenc=" + jobData.liveSetEnc + "&isjob=1&watchingInCourse=1&customPara1="
                                            + classId + "_" + courseId + "&customPara2=" + jobData.authEnc + "&jobfs=0&isNotDrag=" + jobData.isNotDrag + "&livedragenc=" + jobData.liveDragEnc + "&sw=1&ds=0&liveswdsenc=" + jobData.liveSwDsEnc
                                        let liveResult = await request({
                                            'url': href
                                        });
                                        if (!liveResult) {
                                            logs.addLog('获取直播详情失败', 'orange');
                                            break;
                                        }
                                        let jiba = 1
                                        if (!liveResult.responseText.includes('lineVideo =')) {//旧版直播
                                            let duration = liveInfo['temp']['data']['duration'],
                                                timeLongValue = liveInfo['temp']['data']['timeLongValue'] * 60,
                                                liveStatus = liveInfo['temp']['data']['liveStatus']
                                            if (rt <= 0.9) {
                                                duration = duration * (rt + 0.1);
                                            }
                                            if (timeLongValue > duration) {
                                                logs.addLog('直播时长已达标，无需继续观看：' + jobData['property']['title'])
                                                break;
                                            }
                                            else {
                                                duration -= timeLongValue;
                                            }
                                            let isStart = '0',
                                                playTime = 0,
                                                lreportUrl, reportR;
                                            updateBar(0);
                                            nowBar = 0;
                                            barr = setInterval(function () {
                                                nowBar += 10;
                                                updateBar(Math.round(nowBar / duration * 100));
                                            }, 10000);
                                            while (playTime <= duration) {
                                                lreportUrl = $protocol + 'zhibo.chaoxing.com/saveTimePc?streamName=' + jobData['property']['streamName'] + '&vdoid=' + jobData['property']['vdoid'] + '&userId=' + $uid + '&isStart=' + isStart + '&t=' + Date.now() + '&courseId=' + courseId;
                                                isStart = '1';
                                                reportR = await request({
                                                    'url': lreportUrl
                                                });
                                                if (reportR.responseText.includes('success')) {
                                                    if (jiba) {
                                                        logs.addLog(`${jobData.property.title}：已观看${(playTime / 60).toFixed(1)}分钟`)
                                                        jiba = 0
                                                    } else {
                                                        jiba = 1
                                                    }
                                                } else {
                                                    logs.addLog('观看进度上报失败：' + jobData.property.title, 'red')
                                                }
                                                if (playTime == duration) {
                                                    clearInterval(barr);
                                                    logs.addLog('直播回放完成：' + jobData.property.title)
                                                    break
                                                }
                                                playTime += 30
                                                if (playTime > duration) {
                                                    playTime = duration;
                                                }
                                                await sleep(30000);
                                            }
                                            break;
                                        } else {
                                            let lineinfoREGX = liveResult.responseText.match(/var\s*lineVideo\s*=\s+(.*?});\s*var/);
                                            let videoPlayStartTimeREGX = liveResult.responseText.match(/var\s*videoPlayStartTime\s*=\s*([0-9]{1,4});/);
                                            let viewerUrlREGX = liveResult.responseText.match(/var\s*viewerUrl\s*=\s*('|")(.*?)('|");/);
                                            let uInfoREGX = liveResult.responseText.match(/var\s*uInfo\s*=\s*('|")([0-9a-z]{32})('|");/);
                                            if (!lineinfoREGX || !lineinfoREGX[1] || !videoPlayStartTimeREGX || !videoPlayStartTimeREGX[1] || !viewerUrlREGX || !viewerUrlREGX[2] || !uInfoREGX || !uInfoREGX[2]) {
                                                logs.addLog('获取直播详情失败', 'orange');
                                                break;
                                            }
                                            let oldLiveIdREGX = liveResult.responseText.match(/data\s*:\s*{\s*"liveId"\s*:\s*([0-9]{4,50})\s*,/);
                                            if (oldLiveIdREGX && oldLiveIdREGX[1]) {
                                                oldLiveId = oldLiveIdREGX[1]
                                            }
                                            let uInfo = uInfoREGX[2]
                                            let lineinfo = JSON.parse(lineinfoREGX[1].replaceAll('\'', '"'))
                                            let playTime = Number(videoPlayStartTimeREGX[1])
                                            let viewerUrl = viewerUrlREGX[2]
                                            let duration = Number(lineinfo.videoLongtime)
                                            if (duration < 10) {
                                                duration = liveInfo['temp']['data']['duration']
                                            }
                                            function delUrlParam(url, name) {
                                                if (!url) {
                                                    return "";
                                                }
                                                var urlArr = url.split('?');
                                                if (urlArr.length > 1 && urlArr[1].indexOf(name) > -1) {
                                                    try {
                                                        var query = urlArr[1];
                                                        var obj = {}
                                                        var arr = query.split("&");
                                                        for (var i = 0; i < arr.length; i++) {
                                                            arr[i] = arr[i].split("=");
                                                            obj[arr[i][0]] = arr[i][1];
                                                        };
                                                        delete obj[name];
                                                        var urlte = urlArr[0] + '?' + JSON.stringify(obj).replace(/[\"\{\}]/g, "").replace(/\:/g, "=").replace(/\,/g, "&");
                                                        return urlte;
                                                    } catch (e) {
                                                        return url;
                                                    }
                                                }
                                            }
                                            let viewhref = delUrlParam(viewerUrl, "watchMoment") + "&watchMoment=" + playTime;
                                            let viewResult = await request({
                                                'url': viewhref
                                            });
                                            if (rt <= 0.9) {
                                                duration = duration * (rt + 0.1);
                                            }
                                            let isStart = '0',
                                                lreportUrl, reportR, lreportUrl2, reportZ;
                                            updateBar(0);
                                            nowBar = 0;
                                            barr = setInterval(function () {
                                                nowBar += 10;
                                                updateBar(Math.round(nowBar / duration * 100));
                                            }, 10000);
                                            await sleep(800)
                                            await request({
                                                headers: {
                                                    "Referer": href
                                                },
                                                'url': 'https://zhibo.chaoxing.com/userLog/recordAction?operate=%E5%85%89%E6%A0%87%E8%BF%9B%E5%85%A5'
                                            });
                                            await sleep(1123)
                                            let watchMoment
                                            while (playTime <= duration) {
                                                lreportUrl = $protocol + 'zhibo.chaoxing.com/saveTimePc?userId=' + $uid + '&courseId=' + courseId + '&streamName=' + jobData['property']['streamName'] + '&vdoid=' + jobData['property']['vdoid'] + '&isStart=' + isStart;
                                                isStart = '1';
                                                reportR = await request({
                                                    headers: {
                                                        "Referer": href
                                                    },
                                                    'url': lreportUrl
                                                });
                                                if (liveStatus == 4) {
                                                    watchMoment = playTime + +Math.random().toFixed(5)
                                                    lreportUrl2 = $protocol + 'zhibo.chaoxing.com/apis/live/put/watchMoment?liveId=' + oldLiveId + '&streamName=' + jobData['property']['streamName'] + '&vdoid=' + jobData['property']['vdoid'] + '&watchMoment=' + watchMoment + '&t=' + new Date().getTime() + '&u=' + uInfo
                                                    reportZ = await request({
                                                        headers: {
                                                            "Referer": href
                                                        },
                                                        'url': lreportUrl2
                                                    });
                                                } else {
                                                    reportZ = true
                                                }
                                                if (reportR.responseText.includes('success') && (reportZ || reportZ.responseText.includes('请求成功'))) {
                                                    if (jiba) {
                                                        logs.addLog(`${jobData.property.title}：已观看${(playTime / 60).toFixed(1)}分钟`)
                                                        jiba = 0
                                                    } else {
                                                        jiba = 1
                                                    }
                                                } else {
                                                    logs.addLog('观看进度上报失败：' + jobData.property.title, 'red')
                                                }
                                                if (playTime >= duration) {
                                                    clearInterval(barr);
                                                    logs.addLog('直播回放完成：' + jobData.property.title)
                                                    break
                                                }
                                                playTime += 30
                                                if (playTime > duration) {
                                                    playTime = duration;
                                                }
                                                await sleep(30000);
                                            }
                                            break;
                                        }
                                    case 'microCourse':
                                        if (!GM_getValue('doDocument', false)) {
                                            logs.addLog('跳过任务：' + jobData.property.title, 'red');
                                            break;
                                        }
                                        logs.addLog('开始速课任务：' + jobData.property.title);
                                        await sleep(5000);
                                        let domicroCoursResult = await request({
                                            'url': '/ananas/job/microCourse?jobid=' + jobData.jobid + '&knowledgeid=' + chapterId + '&courseid=' + courseId + '&clazzid=' + classId + '&jtoken=' + jobData.jtoken + '&checkMicroTopic=true&microTopicId=undefined&jsoncallback=jQuery3710909116110402' + $n(1, 9) + '_175567939' + $n(1, 9) + '&_=' + new Date() / 1
                                        })
                                        if (!domicroCoursResult) {
                                            logs.addLog('速课任务失败：' + jobData.property.title, 'red');
                                            break;
                                        }
                                        if (domicroCoursResult.response.includes('添加考核点成功')) {
                                            logs.addLog('速课任务完成：' + jobData.property.title, 'green');
                                        } else {
                                            console.log(domicroCoursResult)
                                            logs.addLog('速课任务失败：' + jobData.property.title, 'green');
                                        }
                                        break
                                    case 'chaoxingClass':
                                        //纯手写代码，兄弟，有没有含金量
                                        if (!GM_getValue('doLive', false)) {
                                            logs.addLog('跳过课堂直播任务：' + jobData.property.title, 'red');
                                            break;
                                        }
                                        logs.addLog('开始课堂直播任务：' + jobData.property.title)
                                        let uuid = jobData.property.uuid
                                        let classDetial = await request({
                                            'url': 'https://k.chaoxing.com/apis/chapter/getMeetReview4Job?crossOrigin=true&uuid=' + uuid
                                        });
                                        if (!classDetial) {
                                            logs.addLog('获取课堂直播失败：' + jobData.property.title, 'red');
                                            break;
                                        }
                                        let dataKey
                                        let duration
                                        let userTime
                                        let percent
                                        try {
                                            percent = Number(jobData.property['percent'] ?? 95) + 5
                                            if (percent > 100) {
                                                percent = 100
                                            }
                                            let classJson = JSON.parse(classDetial.responseText);
                                            dataKey = classJson.data[0].dataKey
                                            duration = classJson.data[0].duration
                                            userTime = classJson.data[0].userTime
                                        } catch (e) {
                                            console.log(e)
                                            logs.addLog('解析课堂直播内容失败：' + jobData.property.title, 'red');
                                            break;
                                        }
                                        duration = Math.round(duration * percent / 100)
                                        if (!dataKey) {
                                            logs.addLog('解析课堂直播内容错误：' + jobData.property.title, 'red');
                                            break;
                                        }
                                        if (duration <= 10) {
                                            logs.addLog('此任务有问题，请手动检查：' + jobData.property.title, 'red');
                                            break;
                                        }
                                        if (duration - userTime < 10) {
                                            userTime = duration - 120
                                        }
                                        let stop = false
                                        let a = 0
                                        let errTime = 0
                                        do {
                                            userTime += 10
                                            if (userTime >= duration) {
                                                userTime = duration
                                                stop = true
                                            }
                                            try {
                                                updateBar(Math.round(userTime / duration * 100))
                                            } catch (e) {
                                                console.log(e)
                                            }
                                            let sendUrl = `https://k.chaoxing.com/apis/chapter/addReviewDot4Job?crossOrigin=true&uuid=${uuid}&dataKey=${dataKey}&lastWatchTime=${userTime}`
                                            let watchResult = await request({
                                                headers: {
                                                    'Referer': `https://k.chaoxing.com/res/look/index.html?uuid=${uuid}&_t=202311241720`,
                                                    'Sec-Fetch-Site': 'same-origin'
                                                },
                                                url: sendUrl
                                            })
                                            if (!watchResult) {
                                                errTime++
                                                if (errTime >= 4) {
                                                    logs.addLog('请求失败三次，请检查网络' + jobData.property.title, 'red');
                                                    break loopType;
                                                } else {
                                                    userTime -= 10
                                                    logs.addLog('请求失败，将在10秒后重试' + jobData.property.title, 'orange');
                                                }
                                            } else {
                                                let watchResultJson = JSON.parse(watchResult.responseText);
                                                if (watchResultJson.result && watchResultJson.msg == 'success') {
                                                    if (stop) {
                                                        logs.addLog('课堂直播回放完成：' + jobData.property.title)
                                                    } else if (a % 6 == 0) {
                                                        logs.addLog(`课堂直播已观看：${Math.round(userTime / 60)}分钟，剩余${Math.round((duration - userTime) / 60)}分钟：` + jobData.property.title);
                                                    }
                                                } else {
                                                    logs.addLog('服务器返回信息异常：' + watchResult.responseText);
                                                }
                                            }
                                            a++
                                            if (stop == false) {
                                                await sleep(10000)
                                            }
                                        } while (stop == false)
                                        break
                                    default:
                                        logs.addLog('暂不支持的任务类型：' + (jobData?.type || jobData?.property?.module));
                                }
                            } catch (e) {
                                console.log(e);
                                try { logs.addLog('循环任务时出错：' + ((e && (e.message || e)) || e) + (zmCurJob ? '（任务类型 ' + (zmCurJob.type || '?') + (zmCurJob.property && zmCurJob.property.name ? '：' + zmCurJob.property.name : '') + '）' : ''), 'red') } catch (e) { }
                            }
                        }
                    } catch (e) {
                        console.log(e);
                        try { logs.addLog('循环章节时出错（章节 ' + chapterId + '）：' + ((e && (e.message || e)) || e), 'red') } catch (e) { }
                    }
                }
            }
        }
        hostCheck().then(() => {
            main()
        })
    }
    // 考试作答页面,旧版页面自动跳转到新版,新版页面自动跳转到整卷预览页面
    else if ($l.includes('reVersionTestStartNew')) {
        if ($s['newMooc'] != 'true') {
            $w.location.href = $l + '&newMooc=true';
            return;
        }
        if ($w.maxtime < 10) {
            $w.maxtime = 30
        }
    }
    // 整卷预览页面,在此页面作答
    else if ($l.includes('ans/mooc2/exam/preview')) {
        try {
            const removeMask = setInterval(function () {
                const masks = [...document.querySelectorAll('.mask_div')]
                if (masks.length < 1) {
                    clearInterval(removeMask)
                    return
                }
                masks.forEach(e => {
                    e.remove()
                })
            }, 1000)
        } catch (e) {
            console.log(e);
        }
        let host = hostList[0]
        let token
        const popup = new PopupTool()
        $w.logs = { addLog: (m, c) => popup.addLog(m, c), clear: () => { } };
        function waitMinimized() {
            return new Promise((resolve, reject) => {
                if (!popup.minimized) {
                    resolve()
                }
                let r = setInterval(function () {
                    if (!popup.minimized) {
                        clearInterval(r)
                        resolve()
                    }
                }, 500)
            })
        }
        const addLog = (info, color = 'black') => {
            info = `<span style="color:${color};">${info}</span>`
            popup.addLog(info)
        }
        async function main() {
            try {
                if ($w.maxtime < 30) {
                    alert("【Zemanman 学习助手】\n考试剩余不到30秒，此试卷之前被打开过，现在时间已经耗尽，脚本不保证作答成绩")
                }
                setInterval(e => {
                    if ($w.maxtime < 60 && $w.maxtime > 20) {
                        $w.maxtime = 60
                    }
                }, 500)
                $w.timeOverSubmitTest = () => {
                    alert("【Zemanman 学习助手】\n考试时间已经耗尽")
                    $d.querySelector("#timeOver").value = false
                    $w.maxtime = 2
                }
            } catch { }
            ctk(token)
            let examNameE = $d.querySelector('.padlr24>h2.h2_subject')
            let examName = '课程考试'
            if (examNameE) {
                let examnameeeee = examNameE.innerText
                if (examnameeeee.length > 1 && examnameeeee.length < 20) {
                    examName = examnameeeee
                }
            }
            await (function () {
                return new Promise((resolve, reject) => {
                    let r = setInterval(function () {
                        if (typeof $w.left !== 'undefined' && typeof $w.left === 'number' && !Number.isNaN($w.left)) {
                            popup.setRestCount($w.left)
                            clearInterval(r)
                            resolve()
                        }
                    }, 500)
                })
            })()
            popup.setBaseInfo('<span style="color:green;">正在作答考试</span>')
            await sleep(2000);
            const completeBtn = $d.querySelector('.completeBtn')
            completeBtn.setAttribute('title', '不同题型所占分值不同，实际成绩可能有误差')
            let questionsElements = $d.getElementsByClassName('questionLi'),
                questionNum = questionsElements.length,
                finishdQuestionNum = 0,
                courseId = $s['courseid'] || $s['courseId'];
            addLog('开始考试', 'green')
            for (let questionElement of questionsElements) {
                let questionId = questionElement.getAttribute('data') || questionElement.querySelector('.questionId').value,
                    questionType = $d.getElementsByName('type' + questionId)[0].getAttribute('value'),
                    tm = trim(questionElement.getElementsByClassName('mark_name')[0].innerHTML).replaceAll('\n', '').replace(/^\d+\.([\x00-\x1F\x7F]|\s)*\(.*题([\x00-\x1F\x7F]|\s)*(,|，)([\x00-\x1F\x7F]|\s)*\d*\.?\d*([\x00-\x1F\x7F]|\s)*(分|points)\)([\x00-\x1F\x7F]|\s)*/ig, ''),
                    question = { 'tm': tm, 'questionId': questionId, 'questionType': questionType };
                let optionsElements = $d.getElementsByClassName('choice' + question['questionId']),
                    optionsList = [];
                for (let optionE of optionsElements) {
                    let option = beforeTrim(optionE.nextElementSibling.innerHTML);
                    optionsList.push(option);
                }
                let optionListJson = encodeURIComponent(JSON.stringify(optionsList)),
                    starttime = Date.now(),
                    costtime = Date.now() - starttime,
                    answernum = 0,
                    inputs = questionElement.querySelectorAll('iframe')
                inputs.forEach(e => {
                    if (e.id.includes('ueditor')) {
                        answernum++
                    }
                })
                await waitMinimized()
                let ai = GM_getValue('aiAnswer', false) ? '1' : '0',
                    ctResult = await brequest({
                        method: 'post',
                        headers: {
                            "Content-Type": "application/x-www-form-urlencoded"
                        },
                        timeout: 2e4,
                        data: 'tm=' + encodeURIComponent(tm.replace(/(^([\x00-\x1F\x7F]|\s)*)|(([\x00-\x1F\x7F]|\s)*$)/g, '')) + '&type=' + String(questionType) + '&answernum=' + answernum + '&cid=' + courseId + '&options=' + optionListJson + '&ai=' + ai + '&coursename=' + examName,
                        url: host + 'api/query?token=' + token + '&version=' + $version
                    })
                await waitMinimized()
                if (ctResult) {
                    try {
                        $d.getElementById('answerSheet' + question['questionId']).click();
                        await sleep($n(0.5, 0.8));
                        await waitMinimized()
                    } catch (e) { }
                    let hasAnswer = false;
                    tkLeft(ctResult['left'], token);
                    popup.setRestCount(ctResult['left'])
                    if (ctResult['code'] != 1) {
                        addLog(question['tm'] + '：' + ctResult['msg'], 'red');
                        continue;
                    }
                    let answer = ctResult['data']
                    if (['0', '1', '3'].includes(question['questionType'])) {
                        answer = trim(ctResult['data']).replaceAll(/([\x00-\x1F\x7F]|\s)/g, '');
                        for (let optionE of optionsElements) {
                            let option = trim(optionE.nextElementSibling.innerHTML).replaceAll(/([\x00-\x1F\x7F]|\s)+/ig, '');
                            if (question['questionType'] < 2) {
                                if (question['questionType'] == 0 && answer == option) {//适配有正确答案但答案为类似“十五个工作日”、“五个工作日”会导致include错误
                                    if (!optionE.getAttribute('class').includes('check_answer')) {
                                        optionE.click();
                                    }
                                    hasAnswer = true;
                                    break;
                                }
                                if (option.includes(answer) || answer.includes(option)) {
                                    hasAnswer = true;
                                    if (!optionE.getAttribute('class').includes('check_answer')) {
                                        optionE.click();
                                        await sleep($n(0.5, 1));
                                        await waitMinimized()
                                    }
                                } else {
                                    if (optionE.getAttribute('class').includes('check_answer')) {
                                        optionE.click();
                                        await sleep($n(0.5, 1));
                                        await waitMinimized()
                                    }
                                }
                            } else if (question['questionType'] == 3) {
                                answer = answer.replaceAll(/([\x00-\x1F\x7F]|\s)/g, '');
                                pdresult = panDuan(answer);
                                if (pdresult !== false) {
                                    hasAnswer = true;
                                    if ((pdresult === 'r' && option.includes('对')) || (pdresult === 'w' && option.includes('错'))) {
                                        if (!optionE.getAttribute('class').includes('check_answer')) {
                                            optionE.click();
                                        }
                                    }
                                }
                            }
                        }
                    } else if (question['questionType'] == '2') {
                        let answers = ctResult['data'].split("#!#")
                        if (answers.length == answernum) {
                            let i = 0
                            for (let answer of answers) {
                                i++
                                try {
                                    i > 1 && await sleep(1000)
                                    await waitMinimized()
                                    UE.getEditor("answerEditor" + question['questionId'] + i).setContent(answer)
                                    $w.saveQuestion(question['questionId'], question['questionId'] + i)
                                } catch (e) { }
                            }
                            hasAnswer = true
                        }
                    } else {
                        addLog(question['tm'] + '：暂不支持的题型', 'red')
                    }
                    if (hasAnswer) {
                        addLog(question['tm'] + '：' + answer, 'blue');
                        finishdQuestionNum++;
                    } else {
                        addLog(question['tm'] + '：未找到答案', 'red');
                    }
                    // updateStatus();
                    let sleeptime = $n(3, 5) - costtime;
                    sleeptime < 0 && (sleeptime = 100);
                    await sleep(sleeptime);
                } else {
                    addLog(question['tm'] + '：查题失败', 'red');
                }
            }
            let vgqtlv = Math.floor(finishdQuestionNum / questionNum * 100)
            addLog(`考试作答完成，预估正确率${vgqtlv}%，请检查`, 'green');
            addLog('不同题型所占分值不同，实际成绩可能有误差，请仔细检查', 'green');
        }
        host = await hostCheck()
        if (!host) {
            return
        }
        token = getTkToken()
        if (!token) {
            return
        }
        popup.setToken(token)
        if (!confirm('【Zemanman 学习助手】\n点击确定开始作答考试')) {
            return;
        }
        main()
    }
    // ==================== 新版作业页（mooc2/work/dowork，2023+ 页面结构） ====================
    // 页面结构：div.questionLi.fontLabel.singleQuesId[data=<qid>][typename]
    //   h3.mark_name > span.colorShallow + 题干
    //   input[name="answertype<qid>"][value="0|1|2|3|4..."] + input[name="answer<qid>"]
    //   div.stem_answer > div.answerBg[qid][qtype] > span.num_option[data] + div.answer_p
    //   填空：input[type=text][name="answerEditor<qid><n>"]；简答：textarea[name="answer<qid>"]（UEditor 镜像）
    else if ($l.includes('/mooc2/work/dowork')) {
        let host = hostList[0]
        let token
        const popup = new PopupTool();
        function waitMinimized() {
            return new Promise((resolve, reject) => {
                if (!popup.minimized) {
                    resolve()
                }
                let r = setInterval(function () {
                    if (!popup.minimized) {
                        clearInterval(r)
                        resolve()
                    }
                }, 500)
            })
        }
        function addLog(info, color = 'black') {
            info = `<span style="color:${color};">${info}</span>`
            popup.addLog(info)
        }
        $w.logs = {
            addLog: (log, color = 'black') => {
                addLog(log, color);
            },
            clear: () => { }
        }
        function nhEsc(s) {
            return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
        }
        function nhNorm(s) {
            return String(s == null ? '' : s).replace(/\s+/g, '').toLowerCase();
        }
        function nhQidOf(qE, idx) {
            let qid = qE.getAttribute('data') || '';
            if (!qid) {
                const m = String(qE.id || '').match(/^question(.+)$/);
                if (m) qid = m[1];
            }
            if (!qid) {
                const n = qE.querySelector('input[name^="answertype"], input[name^="answer"]');
                if (n) {
                    const m = (n.getAttribute('name') || '').match(/^(?:answertype|answer)(.+)$/);
                    if (m) qid = m[1];
                }
            }
            return qid || ('idx' + idx);
        }
        function nhTypeOf(qE, qid) {
            const ti = qE.querySelector('input[name="answertype' + qid + '"]') || qE.querySelector('input[name^="answertype"]');
            if (ti) {
                const v = String(ti.value == null ? '' : ti.value).trim();
                if (/^\d+$/.test(v)) return v;
            }
            const label = String(qE.getAttribute('typename') || '') + ' ' + String((qE.querySelector('.colorShallow') || {}).textContent || '');
            const map = [['不定项', '1'], ['多选', '1'], ['单选', '0'], ['填空', '2'], ['判断', '3'], ['名词解释', '5'], ['简答', '4'], ['问答', '4'], ['论述', '6'], ['计算', '7']];
            for (const item of map) {
                if (label.indexOf(item[0]) >= 0) return item[1];
            }
            return '0';
        }
        function nhStemOf(qE) {
            const el = qE.querySelector('.mark_name') || qE.querySelector('.Zy_TItle') || qE.querySelector('h3') || qE;
            let html = '';
            try {
                const clone = el.cloneNode(true);
                clone.querySelectorAll('.colorShallow, .newZy_TItle, .num_option, .qnoRow, .qnoText').forEach((n) => {
                    try { n.remove() } catch (e) { }
                });
                html = clone.innerHTML || '';
            } catch (e) {
                html = el.innerHTML || '';
            }
            let s = trim(html).replace(/^\s*\d+\s*[.、)]\s*/, '');
            s = s.replace(/^[（(【\[]?\s*(?:单选题|多选题|不定项选择题|填空题|判断题|简答题|名词解释|论述题|计算题|问答题)(?:\s*[,，]\s*[\d.]+\s*分)?\s*[)）】\]]?\s*/, '');
            return s;
        }
        function nhOptionsOf(qE) {
            let nodes = Array.from(qE.querySelectorAll('.stem_answer .answerBg'));
            if (!nodes.length) nodes = Array.from(qE.querySelectorAll('.answerBg'));
            nodes = nodes.filter((n, i) => nodes.indexOf(n) === i);
            return nodes.map((el, i) => {
                const numEl = el.querySelector('.num_option, [class*="num_option"]');
                const data = numEl ? String(numEl.getAttribute('data') || '').trim() : '';
                const letterTxt = numEl ? trim(numEl.innerHTML) : '';
                const textHtml = (el.querySelector('.answer_p') || el).innerHTML;
                return {
                    el,
                    data,
                    letter: /^[A-Ha-h]$/.test(letterTxt) ? letterTxt.toUpperCase() : String.fromCharCode(65 + i),
                    text: trim(textHtml)
                };
            });
        }
        function nhFindEditor(field) {
            if (!field) return null;
            let ue = null;
            try { ue = $w.UE || (typeof UE !== 'undefined' ? UE : null); } catch (e) { ue = $w.UE || null; }
            if (!ue) return null;
            const name = field.getAttribute('name') || '';
            const id = field.getAttribute('id') || '';
            const keys = [name, id].filter(Boolean);
            for (const k of keys) {
                try {
                    if (typeof ue.getEditor === 'function') {
                        const ed = ue.getEditor(k);
                        if (ed) return ed;
                    }
                } catch (e) { }
                if (ue.instants && ue.instants[k]) return ue.instants[k];
            }
            if (ue.instants) {
                try {
                    const ks = Object.keys(ue.instants);
                    const hit = ks.find((k) => keys.some((n) => k.indexOf(n) >= 0 || n.indexOf(k) >= 0));
                    if (hit) return ue.instants[hit];
                } catch (e) { }
            }
            return null;
        }
        function nhSetField(field, value) {
            if (!field) return false;
            value = String(value == null ? '' : value);
            const ed = nhFindEditor(field);
            if (ed && typeof ed.setContent === 'function') {
                try {
                    const html = value.split(/\r?\n/).map((line) => {
                        const m = line.match(/^[ \t]+/);
                        const indent = m ? m[0] : '';
                        const rest = indent ? line.slice(indent.length) : line;
                        const nbsp = indent.replace(/\t/g, '    ').replace(/ /g, '&nbsp;');
                        return '<p>' + (nbsp + nhEsc(rest) || '<br/>') + '</p>';
                    }).join('');
                    ed.setContent(html);
                    if (typeof ed.sync === 'function') ed.sync();
                    try {
                        field.dispatchEvent(new Event('input', { bubbles: true }));
                        field.dispatchEvent(new Event('change', { bubbles: true }));
                    } catch (e) { }
                    return true;
                } catch (e) { }
            }
            try {
                if (field.isContentEditable) field.textContent = value;
                else field.value = value;
                field.dispatchEvent(new Event('input', { bubbles: true }));
                field.dispatchEvent(new Event('change', { bubbles: true }));
                field.dispatchEvent(new Event('keyup', { bubbles: true }));
                return true;
            } catch (e) { return false; }
        }
        function nhGetFieldText(field) {
            if (!field) return '';
            const ed = nhFindEditor(field);
            if (ed && typeof ed.getContent === 'function') {
                try { return beforeTrim(ed.getContent()); } catch (e) { }
            }
            if (field.isContentEditable) return beforeTrim(String(field.textContent || ''));
            return beforeTrim(String(field.value == null ? '' : field.value));
        }
        function nhClearChoices(opts) {
            for (const o of opts) {
                const cls = String(o.el.className || '');
                if (cls.indexOf('check_answer') >= 0 || o.el.getAttribute('aria-checked') === 'true') {
                    try { o.el.click(); } catch (e) { }
                }
            }
        }
        async function main() {
            ctk(token)
            await (function () {
                return new Promise((resolve) => {
                    let r = setInterval(function () {
                        if (typeof $w.left !== 'undefined' && typeof $w.left === 'number' && !Number.isNaN($w.left)) {
                            popup.setRestCount($w.left)
                            clearInterval(r)
                            resolve()
                        }
                    }, 500)
                })
            })()
            let courseName = '作业'
            try {
                const ce = $d.querySelector('div.headerwrap>h1>span[title="frdgsgdrs"]>a') || $d.querySelector('.headerwrap h1 a') || $d.querySelector('.headerwrap h1') || $d.querySelector('h2.h2_subject');
                const t = ce ? String(ce.innerText || ce.textContent || '').trim() : '';
                if (t && t.length > 1 && t.length < 30) courseName = t;
            } catch (e) { }
            const courseId = $s['courseid'] || $s['courseId'] || ($d.querySelector('#courseId') || {}).value || '';
            const wid = ($d.querySelector('#workId') || {}).value || ($d.querySelector('#workLibraryId') || {}).value || '';
            popup.setBaseInfo('<span style="color:green;">正在作答新版作业</span>')
            addLog('检测到新版作业页（mooc2/work/dowork），等待题目加载...');
            let tmEs = [];
            for (let w = 0; w < 60; w++) {
                const all = Array.from($d.querySelectorAll('.questionLi'));
                tmEs = all.filter((n, i) => all.indexOf(n) === i && !all.some((o) => o !== n && o.contains(n)));
                if (tmEs.length > 0) break;
                await sleep(500);
            }
            if (!tmEs.length) {
                addLog('没有找到新版作业题目（可能页面结构变化或还没加载完）', 'red');
                popup.setBaseInfo('<span style="color:red;">未识别到新版题目</span>')
                if (confirm('【Zemanman 学习助手】\n未识别到新版作业题目，是否切换到旧版学习通作答？')) {
                    const classId2 = $s['clazzid'] || $s['classid'] || $s['classId'];
                    const courseId2 = $s['courseid'] || $s['courseId'] || courseId;
                    GM_setValue('directToWork', true);
                    const oldUrl = $protocol + $w.location.host.replace(/^.*?\./ig, 'mooc1.') + '/visit/stucoursemiddle?courseid=' + courseId2 + '&clazzid=' + classId2;
                    try { $w.top.location.href = oldUrl; } catch (e) { $w.location.href = oldUrl; }
                }
                return;
            }
            // 等题目数量稳定后再开始，避免只加载了前几题时就开始作答
            let lastCount = -1, stable = 0;
            for (let w = 0; w < 20; w++) {
                const all = Array.from($d.querySelectorAll('.questionLi'));
                const cur = all.filter((n, i) => all.indexOf(n) === i && !all.some((o) => o !== n && o.contains(n))).length;
                if (cur === lastCount) stable++; else { stable = 0; lastCount = cur; }
                if (stable >= 2) break;
                await sleep(350);
            }
            const allNow = Array.from($d.querySelectorAll('.questionLi'));
            tmEs = allNow.filter((n, i) => allNow.indexOf(n) === i && !allNow.some((o) => o !== n && o.contains(n)));
            const total = tmEs.length;
            addLog('共找到 ' + total + ' 道题，开始自动作答');
            await sleep(600);
            let answered = 0;
            for (let i = 0; i < total; i++) {
                const qE = tmEs[i];
                await waitMinimized();
                let qid = nhQidOf(qE, i);
                let tmT = nhTypeOf(qE, qid);
                let question = nhStemOf(qE);
                let opts = nhOptionsOf(qE);
                let optionsList = opts.map((o) => o.text);
                let fields = [];
                if (tmT === '2') {
                    fields = Array.from(qE.querySelectorAll('input[type="text"], input:not([type])')).filter((el) => !/^(answertype|type)\d/.test(el.getAttribute('name') || ''));
                    if (!fields.length) {
                        fields = Array.from(qE.querySelectorAll('input[name^="answerEditor"]')).filter((el) => String(el.type || '').toLowerCase() !== 'hidden');
                    }
                    if (!fields.length) {
                        fields = Array.from(qE.querySelectorAll('textarea')).filter((el) => !/^(answertype|type)\d/.test(el.getAttribute('name') || ''));
                    }
                } else if (!['0', '1', '2', '3'].includes(tmT)) {
                    let ta = qE.querySelector('textarea[name="answer' + qid + '"]');
                    if (!ta) ta = Array.from(qE.querySelectorAll('textarea')).find((el) => !/^(answertype|type)\d/.test(el.getAttribute('name') || ''));
                    if (ta) fields = [ta];
                    else fields = Array.from(qE.querySelectorAll('[contenteditable="true"]'));
                }
                const answernum = tmT === '2' ? fields.length : 0;
                if (!question) {
                    addLog('第 ' + (i + 1) + ' 题题干为空，跳过', 'red');
                    continue;
                }
                if ((tmT === '0' || tmT === '1' || tmT === '3') && !opts.length) {
                    addLog('第 ' + (i + 1) + ' 题没有找到选项，跳过', 'red');
                    continue;
                }
                if (tmT === '2' && !fields.length) {
                    addLog('第 ' + (i + 1) + ' 题没有找到填空输入框，跳过', 'red');
                    continue;
                }
                if (!['0', '1', '2', '3'].includes(tmT) && !fields.length) {
                    addLog('第 ' + (i + 1) + ' 题没有找到作答输入框，跳过', 'red');
                    continue;
                }
                let optionsListJson = encodeURIComponent(JSON.stringify(optionsList));
                let starttime = Date.now();
                let ai = GM_getValue('aiAnswer', false) ? '1' : '0';
                let tkResultJson = await brequest({
                    method: 'post',
                    headers: {
                        "Content-Type": "application/x-www-form-urlencoded"
                    },
                    data: 'tm=' + encodeURIComponent(question) + '&answernum=' + answernum + '&type=' + tmT + '&wid=' + encodeURIComponent(wid) + '&cid=' + encodeURIComponent(courseId) + '&options=' + optionsListJson + '&ai=' + ai + '&coursename=' + encodeURIComponent(courseName),
                    timeout: 2e4,
                    url: host + 'api/query?token=' + (getTkToken()) + '&version=' + $version
                });
                let costtime = Date.now() - starttime;
                let sleeptime = $n(2, 3) - costtime;
                if (sleeptime < 0) sleeptime = 100;
                await sleep(sleeptime);
                await waitMinimized();
                if (!tkResultJson) {
                    addLog('第 ' + (i + 1) + ' 题未找到答案：' + question, 'red');
                    continue;
                }
                if (tkResultJson.code != 1) {
                    addLog('第 ' + (i + 1) + ' 题 AI 接口错误：' + (tkResultJson.msg || '未知原因'), 'red');
                    continue;
                }
                let answer = tkResultJson.data == null ? '' : String(tkResultJson.data);
                if (tkResultJson.left !== undefined && tkResultJson.left !== null) {
                    $w.left = tkResultJson.left;
                    popup.setRestCount(tkResultJson.left);
                }
                const typeLabels = { '0': '单选', '1': '多选', '2': '填空', '3': '判断', '4': '简答', '5': '名词解释', '6': '论述', '7': '计算' };
                let ok = false;
                if (tmT === '0' || tmT === '1' || tmT === '3') {
                    let chosen = [];
                    if (tmT === '3') {
                        let pd = panDuan(answer) || panDuan(question);
                        if (!pd) pd = (nhNorm(answer).indexOf('错') >= 0 || nhNorm(answer).indexOf('false') >= 0 || nhNorm(answer).indexOf('b') >= 0) ? 'w' : 'r';
                        for (const o of opts) {
                            const norm = nhNorm(o.text);
                            const data = nhNorm(o.data);
                            const isRight = norm.indexOf('对') >= 0 || norm.indexOf('正确') >= 0 || norm.indexOf('√') >= 0 || norm.indexOf('true') >= 0 || data === 'true' || data === 'a';
                            const isWrong = norm.indexOf('错') >= 0 || norm.indexOf('错误') >= 0 || norm.indexOf('×') >= 0 || norm.indexOf('false') >= 0 || data === 'false' || data === 'b';
                            if ((pd === 'r' && isRight) || (pd === 'w' && isWrong)) {
                                chosen.push(o);
                                break;
                            }
                        }
                        if (!chosen.length && opts.length) chosen.push(pd === 'w' ? opts[opts.length - 1] : opts[0]);
                    } else {
                        let parts = tmT === '1' ? answer.split('#') : [answer];
                        const normParts = parts.map(nhNorm).filter(Boolean);
                        for (const p of normParts) {
                            let hit = opts.find((o) => nhNorm(o.text) === p);
                            if (!hit) hit = opts.find((o) => { const n = nhNorm(o.text); return n && (n.indexOf(p) >= 0 || p.indexOf(n) >= 0); });
                            if (!hit) {
                                const L = p.length === 1 ? p.toUpperCase() : '';
                                if (L) hit = opts.find((o) => o.letter === L || nhNorm(o.data) === L.toLowerCase());
                            }
                            if (hit && chosen.indexOf(hit) < 0) chosen.push(hit);
                        }
                        if (!chosen.length && opts.length) {
                            // 兜底：AI 返回无法匹配时，如果答案文本里包含某选项，取第一个匹配；仍没有则不乱选
                            for (const o of opts) {
                                const n = nhNorm(o.text);
                                if (n && nhNorm(answer).indexOf(n) >= 0) { chosen.push(o); break; }
                            }
                        }
                    }
                    if (!chosen.length) {
                        addLog('第 ' + (i + 1) + ' 题未匹配到选项：' + answer, 'red');
                        continue;
                    }
                    nhClearChoices(opts);
                    const targets = tmT === '1' ? chosen : [chosen[0]];
                    for (const o of targets) {
                        try { o.el.click(); } catch (e) { }
                        await sleep(220);
                    }
                    await sleep(200);
                    let clsOk = targets.every((o) => /check_answer/.test(String(o.el.className || '')));
                    let hiddenOk = false;
                    try {
                        const hidden = qE.querySelector('input[name="answer' + qid + '"]');
                        const hv = hidden ? String(hidden.value || '').trim() : '';
                        if (hv) {
                            if (tmT === '1') {
                                const keys = targets.map((o) => String(o.data || o.letter || '').trim().toUpperCase()).filter(Boolean);
                                hiddenOk = keys.length > 0 && keys.every((k) => hv.toUpperCase().indexOf(k) >= 0);
                            } else if (tmT === '3') {
                                const d = String(targets[0].data || '').toLowerCase();
                                const hvLow = hv.toLowerCase();
                                hiddenOk = (d && hvLow === d) || (d === 'true' && /^(true|对|正确|√|a)$/i.test(hv)) || (d === 'false' && /^(false|错|错误|×|b)$/i.test(hv));
                            } else {
                                const k = String(targets[0].data || targets[0].letter || '').toUpperCase();
                                hiddenOk = k !== '' && hv.toUpperCase().indexOf(k) >= 0;
                            }
                        }
                    } catch (e) { }
                    ok = clsOk || hiddenOk;
                    if (!ok) {
                        addLog('第 ' + (i + 1) + ' 题已点击选项，但未检测到选中标记，请人工确认：' + nhEsc(question.slice(0, 36)), 'orange');
                        continue;
                    }
                } else if (tmT === '2') {
                    let answers = answer.split('#!#');
                    for (let k = 0; k < fields.length; k++) {
                        nhSetField(fields[k], answers[k] != null ? answers[k] : '');
                        await sleep(160);
                    }
                    await sleep(200);
                    let good = true;
                    for (let k = 0; k < fields.length; k++) {
                        const want = String(answers[k] != null ? answers[k] : '');
                        if (!want) continue;
                        const cur = nhGetFieldText(fields[k]);
                        if (!cur || (cur.indexOf(want) < 0 && want.indexOf(cur) < 0 && nhNorm(cur).indexOf(nhNorm(want)) < 0)) {
                            good = false;
                            break;
                        }
                    }
                    ok = good;
                    if (!ok) {
                        addLog('第 ' + (i + 1) + ' 题填空写入后回读不一致，请人工确认：' + nhEsc(question.slice(0, 36)), 'orange');
                        continue;
                    }
                } else {
                    nhSetField(fields[0], answer);
                    await sleep(250);
                    const want = beforeTrim(answer);
                    const cur = nhGetFieldText(fields[0]);
                    ok = !!cur && (!want || cur.indexOf(want) >= 0 || want.indexOf(cur) >= 0 || nhNorm(cur).indexOf(nhNorm(want)) >= 0);
                    if (!ok) {
                        addLog('第 ' + (i + 1) + ' 题答案写入后回读不一致，请人工确认：' + nhEsc(question.slice(0, 36)), 'orange');
                        continue;
                    }
                }
                if (ok) {
                    answered++;
                    const label = typeLabels[tmT] || tmT;
                    addLog('第 ' + (i + 1) + '/' + total + ' 题 [' + label + '] ' + nhEsc(question.slice(0, 36)) + ' → ' + nhEsc(answer.replace(/#!#/g, ' / ').replace(/#/g, ' / ').slice(0, 100)), 'blue');
                }
                try { popup.setBaseInfo('<span style="color:green;">正在作答新版作业 ' + answered + '/' + total + '</span>') } catch (e) { }
            }
            addLog('新版作业作答完成：已处理 ' + answered + '/' + total + ' 题；请检查后自行保存/提交（不交别忘了点「暂时保存」）', 'green');
            popup.setBaseInfo('<span style="color:green;">新版作业作答完成，请检查后保存/提交</span>');
        }
        host = await hostCheck()
        if (!host) {
            return
        }
        token = getTkToken()
        if (!token) {
            return
        }
        popup.setToken(token)
        if (!confirm('【Zemanman 学习助手】\n检测到新版学习通作业页，是否开始自动作答？（只填答案、不自动提交，答完请检查后保存/提交）')) {
            return;
        }
        main()
    }
    // 新版作业列表页：不再强制切回旧版；用户点开要做的作业，进入 dowork 页后由上面的分支自动作答
    else if ($l.includes('mooc2/work/list?')) {
        try {
            if (!$w.__zmNewWorkTipShown) {
                $w.__zmNewWorkTipShown = true;
                const tip = $d.createElement('div');
                tip.textContent = 'Zemanman：新版作业列表，直接点开要做的作业即可；进入作答页后会自动填答案（无需切换旧版）';
                tip.style.cssText = 'position:fixed;left:50%;top:16px;transform:translateX(-50%);background:#2563eb;color:#fff;padding:8px 16px;border-radius:8px;font-size:14px;z-index:2147483647;box-shadow:0 4px 16px rgba(0,0,0,.2);pointer-events:none;max-width:90vw;text-align:center;';
                ($d.body || $d.documentElement).appendChild(tip);
                setTimeout(function () { try { tip.remove() } catch (e) { } }, 9000);
            }
        } catch (e) { }
    }
    // 作业作答页面
    else if ($l.includes('work/doHomeWorkNew?') && $w.top == $w) {
        let host = hostList[0]
        let token
        const popup = new PopupTool();
        function waitMinimized() {
            return new Promise((resolve, reject) => {
                if (!popup.minimized) {
                    resolve()
                }
                let r = setInterval(function () {
                    if (!popup.minimized) {
                        clearInterval(r)
                        resolve()
                    }
                }, 500)
            })
        }
        function addLog(info, color = 'black') {
            info = `<span style="color:${color};">${info}</span>`
            popup.addLog(info)
        }
        $w.logs = {
            addLog: (log, color = 'black') => {
                addLog(log, color);
            }
        }
        async function main() {
            ctk(token)
            await (function () {
                return new Promise((resolve, reject) => {
                    let r = setInterval(function () {
                        if (typeof $w.left !== 'undefined' && typeof $w.left === 'number' && !Number.isNaN($w.left)) {
                            popup.setRestCount($w.left)
                            clearInterval(r)
                            resolve()
                        }
                    }, 500)
                })
            })()
            let courseName = '作业'
            let titleE = $d.querySelector('div.headerwrap>h1>span[title="frdgsgdrs"]>a')
            if (titleE) {
                let courseNamez = titleE.innerText
                if (courseNamez !== '' && courseNamez.length > 1 && courseNamez.length < 20) {
                    courseName = courseNamez
                }
            }
            let courseId = $s['courseid'] || $s['courseId']
            await sleep(3000);
            let tmEs = $d.getElementsByClassName('TiMu'),
                wid = $d.getElementById('workLibraryId').value
            popup.setBaseInfo('<span style="color:green;">正在作答作业</span>')
            addLog('开始作答作业');
            for (let i = 0, l = tmEs.length; i < l; i++) {
                let tmE = tmEs[i],
                    tmT = 9,
                    tmTEs = tmE.getElementsByTagName('input');
                for (let j = 0, k = tmTEs.length; j < k; j++) {
                    let tmTE = tmTEs[j]
                    if (tmTE.name && tmTE.name.includes('answertype')) {
                        tmT = tmTE.value;
                        break
                    }
                }
                if (!['0', '1', '2', '3'].includes(tmT)) {
                    addLog('不支持的题型', 'red');
                    continue;
                }
                let questionE = tmE.querySelector('.fontLabel') || tmE.querySelector('.Zy_TItle'),//兼容华东理工大学
                    question = trim(questionE.innerHTML),
                    optionsETs = tmE.getElementsByTagName('li'),
                    optionEs = [],
                    optionsList = [],
                    inputEs = tmE.querySelectorAll('iframe'),
                    answernum = 0,
                    questionId = false
                if (tmT == '2') {
                    questionId = tmE.getAttribute('data')
                    if (!questionId) {
                        addLog('无法获取题目信息', 'red');
                        continue;
                    }
                    inputEs.forEach(iframe => {
                        if (iframe.id.includes('ueditor')) {
                            answernum++
                        }
                    })
                } else {
                    for (let j = 0, k = optionsETs.length; j < k; j++) {
                        let optionsET = optionsETs[j],
                            zz = optionsET.getElementsByTagName('input');
                        if (zz.length < 1) {
                            continue;
                        }
                        if (['checkbox', 'radio'].includes(zz[0].getAttribute('type'))) {
                            if (zz[0].checked) {
                                zz[0].checked = '';
                            }
                            optionEs.push(optionsET);
                            optionsList.push(beforeTrim(optionsET.innerHTML).replace(/^[A-Z]([\x00-\x1F\x7F]|\s)+/ig, ''))
                        }
                    }
                }
                optionsList = JSON.stringify(optionsList) === '["",""]' ? ["对", "错"] : optionsList
                await waitMinimized()
                let optionsListJson = encodeURIComponent(JSON.stringify(optionsList)),
                    starttime = Date.now(),
                    ai = GM_getValue('aiAnswer', false) ? '1' : '0',
                    tkResultJson = await brequest({
                        method: 'post',
                        headers: {
                            "Content-Type": "application/x-www-form-urlencoded"
                        },
                        data: 'tm=' + encodeURIComponent(question) + '&answernum=' + answernum + '&type=' + tmT + '&wid=' + wid + '&cid=' + courseId + '&options=' + optionsListJson + '&ai=' + ai + '&coursename=' + courseName,
                        timeout: 2e4,
                        url: host + 'api/query?token=' + (getTkToken()) + '&version=' + $version
                    }),
                    costtime = Date.now() - starttime,
                    sleeptime = $n(2, 3) - costtime,
                    answer = '',
                    hasAnswer = false;
                sleeptime < 0 && (sleeptime = 100);
                await sleep(sleeptime);
                await waitMinimized()
                if (!tkResultJson) {
                    addLog('未找到答案：' + question, 'red');
                    continue;
                }
                if (tkResultJson.code != 1) {
                    if (tkResultJson.msg) {
                        addLog('AI 接口错误：' + tkResultJson.msg, 'red');
                    } else {
                        addLog('AI 接口错误：未知原因', 'red');
                    }
                    continue;
                } else if (tkResultJson.data) {
                    answer = tkResultJson.data
                    $w.left = tkResultJson.left
                    popup.setRestCount(tkResultJson.left)
                }
                if (['0', '1'].includes(tmT)) {
                    answer = trim(answer).replaceAll(/([\x00-\x1F\x7F]|\s)/g, '');
                    for (let j = 0, k = optionEs.length; j < k; j++) {
                        let optionE = optionEs[j],
                            option = trim(optionE.innerHTML).replace(/^[A-Z]([\x00-\x1F\x7F]|\s)+/ig, '').replaceAll(/([\x00-\x1F\x7F]|\s)+/ig, '');
                        if (option == answer || option.includes(answer) || answer.includes(option)) {
                            hasAnswer = true
                            optionE.getElementsByTagName('input')[0].click();
                            if (tmT == '0' && option == answer) {//单选题，并且选项完全匹配，停止后续判断，防止嵌套问题
                                break;
                            }
                        }
                    }
                } else if (tmT == '3') {
                    answer = answer.replaceAll(/([\x00-\x1F\x7F]|\s)/g, '');
                    pdresult = panDuan(answer);
                    if (pdresult === 'r') {
                        optionEs[0].getElementsByTagName('input')[0].click();
                        hasAnswer = true
                    } else if (pdresult === 'w') {
                        optionEs[1].getElementsByTagName('input')[0].click();
                        hasAnswer = true
                    } else {
                        addLog(question + '：未找到答案', 'red');
                    }
                } else {
                    let answers = answer.split("#!#")
                    if (answers.length == answernum) {
                        for (let i = 1; i <= answernum; i++) {
                            try {
                                $w.UE.getEditor("answerEditor" + questionId + i).setContent(answers[i - 1])
                                $w.syncAnswer(questionId, '2')
                            } catch (e) {
                                console.log(e)
                            }
                        }
                        hasAnswer = true
                    }
                }
                if (hasAnswer) {
                    addLog(question + '：' + answer, 'blue');
                }
            }
            addLog('作业作答完成，请检查后自行提交（如果不交别忘了点保存）', 'green');
        }
        host = await hostCheck()
        if (!host) {
            return
        }
        token = getTkToken()
        if (!token) {
            return
        }
        popup.setToken(token)
        if (!confirm('【Zemanman 学习助手】\n点击确定开始作答作业')) {
            return;
        }
        main()
    }
    if ($l.includes('exam-ans/mooc2/exam/exam-list?') || $l.includes('exam-ans/exam/test/examcode/examnotes?')) {//考试中转页面
        await hostCheck()
        let token = getTkToken()
        if (!token) {
            return
        }
        ctk(token)
        let classId = $s['clazzid'] || $s['classid'] || $s['classId'] || $s['classId'],
            courseId = $s['courseid'] || $s['courseId']
        let cpi = $s['cpi'] || '0'
        let examId = courseId + cpi + classId
        GM_setValue('examData' + examId, false)
        const popup = new PopupTool();
        popup.setToken(token)
        popup.setBaseInfo('<span style="color:green;">脚本准备就绪，请进入考试</span>')
        let r = setInterval(function () {
            if (typeof $w.left !== 'undefined' && typeof $w.left === 'number' && !Number.isNaN($w.left)) {
                popup.setRestCount($w.left)
                clearInterval(r)
            }
        }, 500)
    } else if ($l.includes('exam-ans/exam/test/reVersionTestStartNew?')) {
        let mark_info = $d.querySelector('.mark_info')
        if (mark_info && mark_info.innerHTML.includes('已设置不允许整卷预览')) {
            pass
        } else if (typeof $w.topreview == 'function') {
            setInterval(() => { $w.topreview(); }, 1000)
            return
        }
        let classId = $s['clazzid'] || $s['classid'] || $s['classId'] || $s['classId'],
            courseId = $s['courseid'] || $s['courseId']
        let cpi = $s['cpi'] || '0'
        let examId = courseId + cpi + classId
        let data = GM_getValue('examData' + examId, false)
        let nowTime = Math.round(new Date() / 1000)
        let token = getTkToken()
        let host
        if (!data || !data.expire || nowTime >= data.expire) {
            data = {
                lasUpdateLogs: 0,
                lastCheckLefts: 0,
                logs: [],
                lefts: 0,
                right: 0,
                all: 0,
                host: false,
                done: false,
                expire: nowTime + 43200
            }
        } else {
            $w.left = 9999
            host = data.host
            if (data.done === false) {
                data.all++
            }
        }
        host = await hostCheck()
        data.host = host
        $w.left = 9999
        data.lefts = 9999
        data.lastCheckLefts = Math.round(new Date() / 1000)
        GM_setValue('examData' + examId, data)
        const popup = new PopupTool();
        $w.logs = { addLog: (m, c) => popup.addLog(m, c), clear: () => { } };
        function addLog(log, color = 'black') {
            log = `<span style="color:${color}">${log}</span>`
            popup.addLog(log)
        }
        function waitMinimized() {
            return new Promise((resolve, reject) => {
                if (!popup.minimized) {
                    resolve()
                }
                let r = setInterval(function () {
                    if (!popup.minimized) {
                        clearInterval(r)
                        resolve()
                    }
                }, 500)
            })
        }
        let vgqtlv
        if (data.all == 0) {
            vgqtlv = 0
        } else {
            vgqtlv = Math.floor(data.right / data.all * 100)
        }
        popup.setToken(token)
        popup.setRestCount($w.left)
        if (data.logs.length < 1) {
            addLog('开始作答考试')
        } else {
            popup.loadLogs(data.logs)
        }
        if (data.done === true) {
            popup.setBaseInfo(`<span style="color:green;">正在阅卷，不会自动作答</span>`)
            $w.gabifujareset = function () {
                data.done = 1
                GM_setValue('examData' + examId, data)
                addLog('已开启单题作答模式，进入任何一题会重新做')
            }
            addLog('现在是阅卷模式，你切换到任何题目都不会自动作答，<a style="cursor:pointer;color:blue;" onclick="gabifujareset()">点我开启单题作答模式</a>', 'green')
            return
        } else if (data.done === 1) {
            popup.setBaseInfo(`<span style="color:green;">正在单题作答，不会自动切换下一题</span>`)
            $w.gabifujareset = function () {
                data.done = true
                GM_setValue('examData' + examId, data)
                addLog('已开启阅卷模式，切换到任何题都不会作答')
            }
            addLog('单题作答中，答完题后不会自动切换，<a style="cursor:pointer;color:blue;" onclick="gabifujareset()">点我开启阅卷模式</a>(不会做任何题)', 'green')
        } else {
            popup.setBaseInfo(`<span style="color:green;">已答${data.all}题，正确率${vgqtlv}%，正在考试中</span>`)
        }
        GM_setValue('examData' + examId, data)
        await waitMinimized()
        const questionBox = $d.querySelector('.noSplitBx')
        if (!questionBox) {
            addLog('获取题目失败，请刷新页面重试', 'red')
            return
        }
        const typeE = questionBox.querySelector('h2.type_tit')
        if (!typeE) {
            addLog('获取题目类型失败，请刷新页面重试', 'red')
            return
        }
        let type = -1
        let hasRightAnswer = false
        if (typeE.innerHTML.includes('单选题')) {
            type = 0
        } else if (typeE.innerHTML.includes('多选题')) {
            type = 1
        } else if (typeE.innerHTML.includes('填空题')) {
            type = 2
        } else if (typeE.innerHTML.includes('判断题')) {
            type = 3
        }
        if (type != -1) {
            let examName = ''
            let examNameE = $d.querySelector('div.marking_left_280>div.padlr24>h2.h2_subject')
            if (examNameE) {
                examName = examNameE.innerText
            }
            // addLog('题型为'+type)
            let tmFuck = questionBox.querySelector('h3.mark_name.colorDeep')
            if (!tmFuck) {
                addLog('获取题目失败，请刷新页面重试', 'red')
                return
            }
            tmFuck = beforeTrim(tmFuck.innerHTML.replaceAll('\n', '').replaceAll('\r', ''))
            let tmMatchs = tmFuck.match(/^\s*\d+\.\s*\(.{2,10}题,\s*\d+\.\d+\s*分\)\s*(.+)\s*$/)
            console.log(tmMatchs)
            if (tmMatchs.length != 2) {
                addLog('题目解析失败，请刷新页面重试', 'red')
                return
            }
            const tm = tmMatchs[1]
            if (!tm || tm == '') {
                addLog('题目为空，跳过', 'red')
                return
            }
            // addLog('题目为'+tm)
            let smartOptions = {}
            let realOptions = []
            let answerNum = 0
            let answerBox = []
            if (type < 2) {
                let optionsBox = questionBox.querySelector('div.stem_answer')
                if (!optionsBox) {
                    addLog('选择题获取选项失败，跳过', 'red')
                    return
                }
                let optionEs = [...optionsBox.children]
                if (optionEs.length < 1 || optionEs.length > 10) {
                    addLog('选择题选项数量异常:' + optionEs.length, 'red')
                    return
                }
                for (let optionE of optionEs) {
                    let option = beforeTrim(optionE.innerHTML.replaceAll('\n', '').replaceAll('\r', ''))
                    if (option == '') {
                        addLog('某一个选项获取失败，请注意检查', 'red')
                        continue
                    }
                    let optionMatchs = option.match(/^\s*[A-Z]{1}\s*(.+)\s*$/)
                    if (optionMatchs.length != 2) {
                        addLog('某一个选项获取失败1，请注意检查', 'red')
                        continue
                    }
                    option = optionMatchs[1]
                    let trimOption = trim(option)
                    if (option == '') {
                        addLog('某一个选项获取失败2，请注意检查', 'red')
                        continue
                    }
                    // addLog('选项'+option)
                    realOptions.push(option)
                    smartOptions[trimOption] = optionE
                }
                if (realOptions.length < 1) {
                    addLog('选择题没有选项，跳过', 'red')
                    return
                }
                if (realOptions.length == 2 && panDuan(realOptions[0]) && panDuan(realOptions[1])) {
                    type = 3
                }
            }
            if (type == 2) {
                answerBox = [...questionBox.querySelectorAll('.Answer')]
                answerNum = answerBox.length
                if (answerNum < 1 || answerNum > 10) {
                    addLog('填空题数量不足，跳过', 'red')
                    return
                }
            }
            if (type == 3) {
                let optionEs = questionBox.querySelectorAll('div.judgeoption')
                if (optionEs.length != 2) {
                    addLog('判断题选项异常，跳过', 'red')
                    return
                }
                smartOptions['r'] = optionEs[0]
                smartOptions['w'] = optionEs[1]
            }
            let optionsJsonText = JSON.stringify(realOptions)
            let ai = GM_getValue('aiAnswer', false) * 1
            let beforeRequestTime = Date.now()
            let sleepTime = $n(2, 4)
            let tkResultJson = await brequest({
                method: 'post',
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded"
                },
                data: 'tm=' + encodeURIComponent(decodeHtmlEntities(tm).replace(/(^([\x00-\x1F\x7F]|\s)*)|(([\x00-\x1F\x7F]|\s)*$)/g, '')) + '&type=' + type + '&answernum=' + answerNum + '&options=' + optionsJsonText + '&ai=' + ai + '&coursename=' + examName,
                url: host + 'api/query?token=' + (getTkToken()) + '&version=' + $version,
                "timeout": 2e4
            });
            await waitMinimized()
            let leftTime = Math.round(new Date() / 1000) - nowTime
            let randomSleepTime = $n(3)
            if (leftTime < randomSleepTime) {
                await sleep(leftTime)
            }
            let realAnswer = '暂无'
            if (!tkResultJson) {
                addLog('未找到答案：' + tm, 'red');
            } else if (tkResultJson.code != 1) {
                if (tkResultJson.msg) {
                    addLog('题库错误：' + tkResultJson.msg, 'red');
                } else {
                    addLog('题库错误：未知原因', 'red');
                }
            } else if (tkResultJson.data) {
                realAnswer = tkResultJson.data;
                if (Date.now() - sleepTime < beforeRequestTime) {
                    await sleep(sleepTime - Date.now() + beforeRequestTime)
                }
                if (type == 0) {
                    realAnswer = trim(realAnswer)
                    if (realAnswer == '') {
                        addLog('未找到对应答案：' + tm, 'red');
                    } else if (smartOptions[realAnswer]) {
                        hasRightAnswer = true
                        if (smartOptions[realAnswer].getAttribute('aria-checked') != 'true') {
                            smartOptions[realAnswer].click()
                        }
                    } else {
                        addLog('未找到对应答案1：' + tm, 'red');
                    }
                } else if (type == 1) {
                    let rightOptions = realAnswer.split('#')
                    if (rightOptions.length < 1 || rightOptions.length > smartOptions.length) {
                        addLog('未找到对应答案2：' + tm, 'red');
                    } else {
                        for (let z in smartOptions) {
                            option = smartOptions[z]
                            let span = option.querySelector('span.addMultipleChoice')
                            if (span && span.className.includes('check_answer_dx')) {//已选中的多选题取消选中
                                option.click()
                                await sleep($n(0, 1))
                            }
                        }
                        let fuck_me_please = false
                        for (let rightoption of rightOptions) {
                            rightoption = trim(rightoption)
                            if (rightoption === '') {
                                continue
                            }
                            if (smartOptions[rightoption]) {
                                smartOptions[rightoption].click()
                            } else {
                                addLog('未找到对应答案3：' + tm, 'red');
                                fuck_me_please = true
                                break
                            }
                        }
                        if (!fuck_me_please) {
                            hasRightAnswer = true
                        }
                    }
                } else if (type == 2) {
                    let answers = realAnswer.split("#!#")
                    let ueditorInputEs = [...$d.querySelectorAll('textarea[name^="answerEditor"]')]
                    let ueditorIds = []
                    for (let ueditorInputE of ueditorInputEs) {
                        ueditorIds.push(ueditorInputE.getAttribute('name'))
                    }
                    if (answers.length != answerNum || ueditorInputEs.length != answerNum || ueditorIds.length != answerNum) {
                        addLog('填空题答案数量不一致：' + tm, 'red');
                    } else {
                        for (let i = 0, l = answerNum; i < l; ++i) {
                            try {
                                UE.getEditor(ueditorIds[i]).setContent(answers[i])
                                await sleep($n(1, 2))
                                if (i == l - 1) {
                                    hasRightAnswer = true
                                }
                            } catch {
                                addLog('填空题作答失败：' + tm, 'red');
                                break
                            }
                        }
                    }
                } else if (type == 3) {
                    realAnswer = trim(realAnswer)
                    let realAnswerZ = panDuan(realAnswer)
                    if (realAnswerZ === false) {
                        addLog('未找到对应答案：' + tm, 'red');
                    } else if (smartOptions[realAnswerZ]) {
                        let checccck = smartOptions[realAnswerZ].querySelector('span')
                        if (checccck) {
                            hasRightAnswer = true
                            if (!checccck.className.includes('check_answer')) {
                                smartOptions[realAnswerZ].click()
                            }
                        } else {
                            addLog('未找到对应答案2：' + tm, 'red');
                        }
                    } else {
                        addLog('未找到对应答案1：' + tm, 'red');
                    }
                }
                if (hasRightAnswer) {
                    if (data.done === false) {
                        data.right++
                    }
                    addLog(tm + '：' + realAnswer, 'green');
                }
            }
            if (tkResultJson.left || tkResultJson.left === 0) {
                tkLeft(tkResultJson.left, getTkToken());
                $w.left = tkResultJson.left
                popup.setRestCount($w.left)
                if (tkResultJson.left < 1) {
                    addLog('答题次数不足，答题自动暂停');
                    while ($w.left < 1) {
                        ctk(getTkToken())
                        await sleep(10000);
                    }
                }
            }
        } else {
            addLog('不支持的题型，跳过')
        }
        data.logs = popup.exportLogs()
        GM_setValue('examData' + examId, data)
        if (data.done === 1) {
            return
            //单题作答不跳转
        }
        let NextButtons = [...$d.querySelectorAll('div.nextDiv>a')]
        if (NextButtons.length > 0) {
            let nextE = NextButtons[NextButtons.length - 1]
            if (nextE.innerHTML.includes('下一题')) {
                popup.addLog('即将跳转下一页')
                await sleep(500)
                await waitMinimized()
                nextE.click()
            } else {
                $w.gabifujareset = function () {
                    data.done = 1
                    GM_setValue('examData' + examId, data)
                }
                data.done = true
                GM_setValue('examData' + examId, data)
                addLog('考试做答完成，请检查试卷，已开启阅卷模式，现在你切换到任何题目都不会自动作答，<a style="cursor:pointer;color:blue;" onclick="gabifujareset()">点我开启单题作答模式</a>(用于补充未作答题目)', 'green')
            }
        } else {
            addLog('未找到下一题按钮，请手动切换')
        }
    }
    if ($l.includes('/mooc-ans/work/getAllWork?')) {
        await hostCheck()
        let token = getTkToken()
        if (!token) {
            return
        }
        ctk(token)
        const popup = new PopupTool();
        popup.setToken(token)
        popup.setBaseInfo('<span style="color:green;">脚本准备就绪，请进入作业</span>')
        let r = setInterval(function () {
            if (typeof $w.left !== 'undefined' && typeof $w.left === 'number' && !Number.isNaN($w.left)) {
                popup.setRestCount($w.left)
                clearInterval(r)
            }
        }, 500)
    }
})();