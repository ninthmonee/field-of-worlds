# 终端版

双击 `index.html` 打开。第一次打开会播放开机动画，按任意键可以跳过（每次打开浏览器只播一次）。

## 玩法

- 首屏的网络球可以用鼠标拖动旋转，带惯性
- 右上角三个色块切换荧光色（绿 / 琥珀 / 青），"音效"和"特效"可以单独开关
- 在任何地方按 ` 键（数字 1 左边那个）直接跳到终端
- 终端里输入 `help` 查看所有命令，Tab 自动补全，↑ ↓ 翻历史，Ctrl+L 清屏
- 常用命令：`ls`、`ls articles`、`open accremind`、`cat skills.json`、`theme amber`、`matrix`、`hack`、`reboot`
- 点开任何内容都会以终端窗口的形式打开，网址会变成 `#/p/内容标识`，可以直接分享；按 Esc 关闭

## 增强包（extras.js）

- 往下滚动时网络球会放大加速、冲出屏幕；每个区块第一次出现时会被一道扫描光"解密"出来
- 项目卡片、关于窗口、雷达图会跟着鼠标做 3D 倾斜；鼠标移动会洒下字符尾迹；按钮会被光标吸住
- 右键打开终端风格菜单（按住 Shift 右键是浏览器原来的菜单）
- 90 秒不操作进入字符隧道屏保，动一下就回来；终端里输入 `saver` 可以立即启动
- 终端新命令：`snake`（贪吃蛇，方向键或 WASD，手机上可以滑动）、`neofetch`、`top`、`tree`、`fortune`
- 隐藏秘籍：页面上依次按 ↑ ↑ ↓ ↓ ← → ← → B A
- 不想要这些效果：点右上角"特效"关掉即可；或者删掉 index.html 里引用 extras.js 的那一行

## 修改内容

只需要改 `content.js`：

- `SITE.name / handle / host`：名字、终端用户名、主机名
- `SITE.role / slogan / intro / whoami`：首屏和"关于"的文案
- `SITE.echoes`（可选）：首屏 echo 循环打出的几句话，不填就只打 `slogan`
- `SITE.traits / timeline / skills`：标签、经历、能力（能力会画成雷达图）
- `SITE.contact / quote`：联系方式和结尾那句话
- `CONTENT`：项目、文章、视频、博客，格式和其他版本完全相同；项目可以加 `status: "LIVE"` 或 `"WIP"`

不需要改 `app.js` 和 `styles.css`。想调整荧光色，在 `styles.css` 最上面改三组颜色变量。
