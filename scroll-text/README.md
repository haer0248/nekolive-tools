# 小工具-滾動字幕
[`https://tools.nekolive.net/scroll-text/`](https://tools.nekolive.net/scroll-text/)  

用瀏覽器打開網址會看到設定頁，儲存後把「OBS 瀏覽器來源」的網址貼到 OBS，之後改設定會自動更新。  
在 OBS 裡，或網址加上 `obs=1` 時，只會顯示畫面。要在 OBS 停駐視窗開設定頁，網址加上 `?obs=0`。

## 網址參數
舊的網址會繼續有效。網址帶有下面任何一個參數（再加上 `obs=1`）時，畫面照網址的內容顯示，不會跟著設定頁更新。

| qs | 說明 | 預設 |
| --- | --- | --- |
| `text` | 文字，每則用 `[BR]` 分開 | `歡迎來到直播間！[BR]記得按下追隨與訂閱[BR]感謝大家的支持` |
| `position` | `bottom` 畫面底部、`top` 畫面頂部 | `bottom` |
| `direction` | 換下一則的方向，`up` 往上、`down` 往下 | `up` |
| `align` | `left`、`center`、`right` | `center` |
| `interval` | 每則停留秒數 | `4` |
| `speed` | 換下一則的動畫秒數 | `0.6` |
| `loop` | `0` 播完最後一則就停住 | `1` |
| `wrap` | `true` 文字太長時換行 | `false` |
| `marquee` | `true` 文字太長時橫向捲動，跟 `wrap` 只能選一個 | `false` |
| `marquee_speed` | 橫向捲動速度（像素/秒） | `150` |
| `marquee_pause` | 捲完後停留秒數 | `1` |
| `font` | 字體名稱 | `'Noto Sans TC', sans-serif` |
| `size` | 字體大小，單位可以是 px、em、rem、% | `200%` |
| `font_color` | 文字顏色 | `#000000` |
| `outline_color` | 外框顏色 | `#ffffff` |
| `outline_size` | 外框粗細（px） | `3` |

顏色的 `#` 在網址裡要寫成 `%23`，`%` 要寫成 `%25`。在設定頁按「複製不連雲端的網址」可以直接產生。

## 自訂 CSS
```css
:root {
    --st-color: #ffffff;
    --st-size: 48px;
    --st-pad-x: 0px;
}
.ticker-text {
    letter-spacing: 2px;
}
```
