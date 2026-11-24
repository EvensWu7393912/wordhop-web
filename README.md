# 单词快跑 · 网页版

> **这是 `bilibili-toy` 分支：B 站 AI 创造公开赛的参赛版**，传到 B 站 Toy 平台用，不是 GitHub Pages 上那一版（那是 `main`，推上去就上线）。
> 和 `main` 的不同：只学英语、界面只有中文；默认像素画风；字体打进包里（`third-party/fusion-pixel/`），不连任何外部地址；没有新窗口链接、没有自定义词表的输入框和文件上传（Toy 平台不允许）。
> 打包：`sh pack-toy.sh`，出 `dist/单词快跑-toy.zip`，`index.html` 在压缩包根目录。规则和待办见 `项目/marketing/分析/活动-2026-11-24.md`。

像素风的背单词跑酷小游戏，打开网页就能玩，不用下载、不用登录。

**在线试玩：** https://evenswu7393912.github.io/wordhop-web/

题目挂在画面顶部，答案写在路上的门牌上：带着角色在路上自由走位，碰到写着正确答案的门就算答对。旅程模式三站路，站与站之间是真正的岔路口，终点会把这趟错过的词再考一遍；也有无尽模式。

- 词库：高考、四级、六级、考研、雅思、托福等考试词表，也可以按难度（A1–C2）选。
- 操作：方向键 / WASD 走位，空格暂停；手机上直接拖动。
- 进度（学过的词、旅程记录、农场）保存在你这台设备的浏览器里，清除浏览器数据会丢。

## 关于这个仓库

这是 TapTap 小游戏「单词快跑」的网页公开版，从主仓库导出静态文件：`index.html`、`style.css` 和 `js/`（出题、计分、旅程、像素美术都在里面，没有外部图片）。没有后端：完整版里同步 ChatGPT 档案的功能在这里换成了只存本机（`js/cloud-profile.js`）。

本地运行：

```bash
python3 -m http.server 8000
```

然后打开 http://localhost:8000 。

## 许可

代码以 [MIT 许可](LICENSE) 开源。下面的第三方数据各自沿用原许可。

## 第三方数据

- 词典释义来自 [ECDICT](https://github.com/skywind3000/ECDICT)，许可见 `third-party/ECDICT-LICENSE`。
- 词频来自 [FrequencyWords](https://github.com/hermitdave/FrequencyWords)，许可见 `third-party/FREQUENCY-WORDS-LICENSE.txt`。
- 像素中文字体 [Fusion Pixel Font](https://github.com/TakWolf/fusion-pixel-font)，通过 jsDelivr 加载。
