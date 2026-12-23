# 小工具-滿版跑馬燈
[`https://tools.nekolive.net/obs_marquee`](https://tools.nekolive.net/obs_marquee)  

用瀏覽器打開網址會看到設定頁，儲存後把「OBS 瀏覽器來源」的網址貼到 OBS，之後改設定會自動更新。  
在 OBS 裡，或網址加上 `obs=1` 時，只會顯示畫面。要在 OBS 停駐視窗開設定頁，網址加上 `?obs=0`。

## 網址參數
舊的網址會繼續有效。網址帶有下面任何一個參數（再加上 `obs=1`）時，畫面照網址的內容顯示，不會跟著設定頁更新。

| qs | 說明 | 預設 |
| --- | --- | --- |
| `text` | 文字，用 `[BR]` 分開 | `預設文字。[BR]第二行[BR]更多行` |
| `position` | `top` 畫面頂部、`bottom` 畫面底部 | `top` |
| `direction` | `left` 由右至左、`right` 由左至右 | `left` |
| `scrollamount` | 捲動速度，1 到 100，`1` 大約是每秒 12 像素 | `6` |
| `timerEnable` | `0` 不顯示時間 | `1` |
| `font` | 字體名稱 | `'Noto Sans TC', sans-serif` |
| `size` | 字體大小，單位可以是 px、em、rem、% | `120%` |
| `font_color` | 文字顏色 | `#000000` |
| `color` | 漸層起始色 | `#FD783A` |
| `color_end` | 漸層結束色 | `#FF9797` |
| `angle` | 漸層角度，0 到 360 | `270` |
| `transparent` | `true` 透明背景 | `false` |

顏色的 `#` 在網址裡要寫成 `%23`，`%` 要寫成 `%25`。在設定頁按「複製不連雲端的網址」可以直接產生。
