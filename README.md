# 英雄坛说 (Heroes Tale) — 浏览器重制版

把 20 年前文曲星(NC2000c)电子词典上的经典武侠 RPG《英雄坛说》用 **Node + 浏览器** 重新实现。

## 运行

需要本机有 Node.js。零依赖，无需 `npm install`。

```bash
node server.js
```

然后浏览器打开 **http://localhost:3000** 即可。存档自动存于浏览器 localStorage。

> 想自定义端口：`PORT=8080 node server.js`

## 操作

| 按键 | 作用 |
|------|------|
| 方向键 / WASD | 角色移动、菜单选择 |
| Enter / 空格 | 确认（面对 NPC 或物体触发交互 / 呼出 NPC 菜单）|
| Esc / X | 取消 / 呼出主菜单 |
| 字母数字键 | 角色创建时输入姓名 |

## 游戏玩法

创建角色（形象/姓名/四属性：膂力·敏捷·悟性·根骨，每项 10–30 且总和 ≤ 80），14 岁出生在**平安镇**。游戏目标：

1. **积蓄实力**：找西边「老婆婆」做义工任务；杂货铺买吃喝；井水解渴；家中睡觉恢复。
2. **拜师学艺**：8 大门派在各方位（八卦/花间/红莲/兽王/太极/雪山/茅山/尹贺），满足入门要求即可拜师请教师门武功。
3. **六种任务**：义工、寻物、拜访(村长)、杀人(平一指)、除恶(捕快)、石料。
4. **暗黑坛主线**：经验达 80000 后村长授予据点地图，依次剿灭八据点+总瓢把子。
5. **通关**：打败六大掌门夺取三角石板，于「时空的尽头」击败最终 BOSS，根据表现获得 11 种称号之一。

## 数据来源

游戏数据**全部取自原版开源资料**（`refer_to/` 内 NC2000c 汇编源码）：

- **120+ NPC**（含姓名/属性/技能/装备/物品，解析自 `npc_data.gb`）
- **42 种武功**（含每招的 AP/DP/PP/伤害/内力及战斗文案，解析自 `kf_data.gb`）
- **82 种道具**（含名称与描述，解析自 `goods_data`）
- **24 种绝招**、**武艺等级成语表**(不堪一击→返璞归真)

提取脚本：`node tools/extract.js`（从 `tools/in/*.utf8` 重新生成 `public/js/data.js`）。源文件用系统 `iconv` 由 GB18030 转 UTF-8。

## 目录结构

```
server.js              # 零依赖 Node 静态服务器
package.json
tools/
  extract.js           # 从源码解析真实数据 → data.js
  in/                  # GB18030→UTF-8 的源数据(utf8)
public/
  index.html           # LCD 复古外壳 + 操作面板
  style.css            # (内联于 index.html)
  js/
    data.js            # 自动生成的真实游戏数据
    const.js           # 常量/ID枚举/门派/武艺等级/道具属性
    state.js           # 玩家与NPC状态对象
    world.js           # 地图世界(平安镇枢纽 + 8门派 + 野外)
    render.js          # Canvas LCD 复古渲染器
    input.js           # 键盘输入
    engine.js          # 主引擎(移动/碰撞/朝向/时间)
    goods.js           # 背包/装备/商店
    menus.js           # 主菜单/状态/武功/功能/拜师/请教
    battle.js          # 回合制战斗(复刻 fight.s AP/DP/PP)
    quests.js          # 6 种任务
    plot.js            # 暗黑坛主线/六大掌门/称号
    save.js            # localStorage 存读档
    main.js            # 入口与渲染循环
refer_to/              # 原版开源资料(只读引用)
```

## 技术说明

- 纯 Node 后端：仅用内置 `http`/`fs`，无第三方依赖。
- 前端无框架：原生 Canvas + DOM，所有逻辑在浏览器运行，存档用 localStorage。
- 画面仿文曲星 LCD（160×80 像素放大），4 级灰绿。
- 战斗公式忠实于原作汇编 `fight.s`：攻击点(AP) vs 闪避点(DP) vs 招架点(PP)，命中后 `cal_damage` 计算伤害。

## 版权

游戏概念、数据来自网络开源资料，仅供学习娱乐，不得商用。原作者版权所有。
