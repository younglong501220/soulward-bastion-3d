# 鎮魂堡壘 3D（Soulward Bastion 3D）

把三款塔防合成一款 3D 塔防：2D-102 城堡塔防（Bastion Defense）、3D-002 妖怪塔防、3D-014 還魂之地。原本三款保留不動。

- 四章戰役、每章 3 關：王國邊城、妖怪山道、幽冥古鎮、天魔領域
- 3D 畫面用 three.js；塔、敵人和場景用程式畫，士兵與英雄用 KayKit Adventurers（CC0）
- 存檔放在瀏覽器（localStorage），key 以 `soulward-bastion-3d-save-v1:` 開頭

## 開發進度

1. ✅ 第一階段：3D 戰場骨架、王國邊城第 1 關「青林哨站」（兩條路線、8 波）、箭塔／法師塔／砲塔 1–3 級、暫停、變速、存檔
2. ✅ 第二階段：7 種塔、第 4 級分支、合體、兵營士兵、英雄、法術（士兵與英雄人物：KayKit Adventurers，CC0）
3. ✅ 第三階段：18 種敵人（含 4 隻首領）、4 種精英詞綴、四章 12 關（依序解鎖）、星等、天賦樹（星星換點數）、濃霧與血月、三種難度、無盡模式
4. 第四階段：圖鑑、成就、戰報、教學、說明、音樂
5. 第五階段：手機版面、畫質設定、實機試玩

## 指令

```bash
npm install
npm run dev        # 開發
npm run build      # 建置到 dist/
npx tsx scripts/sim.ts   # 電腦自己玩一遍，檢查關卡難度
```
