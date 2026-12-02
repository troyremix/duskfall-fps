# 暮钟城 · DUSKFALL

暮钟响过，海门紧闭。你是留在城里的守夜人，手里只有一支单发燧发火枪。穿过王冠广场、柏树回廊和海门，清掉守敌、点亮三座烽火，赶在天明前出城。一局约 5–7 分钟。

**[下载 08.1 单文件游戏](https://github.com/troyremix/duskfall-fps/releases/download/v8.1/Duskfall-8.1.html)**，用支持 WebGL 2 的桌面版 Chrome 或 Edge 打开即可离线游玩。标题页可以进入主线，也可以先去靶场试枪。08.1 修复了高帧率下按空格只能跳起一点的问题。

![游戏中的王冠广场](docs/crown-square.jpg)

## 操作

| 动作 | 键鼠 |
| --- | --- |
| 移动、疾行、跳跃 | WASD、Shift、空格 |
| 瞄准 | 按住右键，或按 Q 切换 |
| 开火、装填 | 左键、R |
| 点燃烽火 | 肃清该区后靠近火盆，按住 E |
| 暂停 | Esc |

## 从源码构建

在项目根目录用 Node.js 运行以下命令。构建所需的引擎、脚本和 15 张贴图都已随仓库提供。

```sh
node build.cjs
node verify.cjs
```

成品是根目录的 `暮钟城.html`。想在本机调试时，运行 `node serve.cjs`，打开 [本地预览](http://127.0.0.1:8766/)。[浏览器自检](http://127.0.0.1:8766/?qa=1) 会在页面里显示关卡、战斗、音效和操作的检查结果。

```sh
node test-jump.cjs
node test-look.cjs
node test-geometry.cjs
node test-walls.cjs
```

`src/city.js` 定义街区、坡道和敌人位置，`src/encounters.js` 控制增援与烽火解锁。`src/models.js` 构建角色和火枪，`src/audio.js` 合成声音。构建使用 `assets/packed/` 里的 JPEG；需要重新制作贴图时，可在 Windows 上依次运行 `fetch-materials.ps1` 和 `pack-materials.ps1`。

引擎是 Three.js r180（MIT），城墙、石路和屋瓦的扫描材质来自 Poly Haven（CC0）。[引擎许可](THREE-LICENSE.txt) · [材质来源与许可](ASSET-LICENSES.md)
