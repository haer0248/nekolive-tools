# 小工具-DVD 彈跳文字
[`https://tools.nekolive.net/obs_dvd`](https://tools.nekolive.net/obs_dvd)  

用瀏覽器打開網址會看到設定頁，儲存後把「OBS 瀏覽器來源」的網址貼到 OBS，之後改設定會自動更新。  
在 OBS 裡，或網址加上 `obs=1` 時，只會顯示畫面。要在 OBS 停駐視窗開設定頁，網址加上 `?obs=0`。

## 網址參數
舊的網址會繼續有效。網址帶有下面任何一個參數（再加上 `obs=1`）時，畫面照網址的內容顯示，不會跟著設定頁更新。

| qs | 說明 | 預設 |
| --- | --- | --- |
| `text` | 顯示文字 | `吃晚餐` |
| `font` | 字體名稱 | `'Noto Sans TC', sans-serif` |
| `fontSize` | 字體大小，單位可以是 px、em、rem、% | `5rem` |
| `fontColor` | 文字顏色 | `#ffffff` |
| `outlineColor` | 外框顏色 | `#000000` |
| `outlineSize` | 外框粗細（px） | `3` |
| `speed` | 移動速度，0 到 1000，`0` 停在原地 | `300` |
| `opacity` | 背景不透明度，0 到 100 | `90` |
| `randomAngle` | `true` 每次反彈換一個角度 | `false` |
| `cornerBounceFx` | `true` 偶爾撞進角落 | `false` |
| `boxPadding` | `true` 背景四周留空間，文字固定排成一行 | `false` |

顏色的 `#` 在網址裡要寫成 `%23`，`%` 要寫成 `%25`。在設定頁按「複製不連雲端的網址」可以直接產生。
