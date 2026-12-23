# 小工具-每年倒數計時
[`https://tools.nekolive.net/years`](https://tools.nekolive.net/years)  

用瀏覽器打開網址會看到設定頁，儲存後把「OBS 瀏覽器來源」的網址貼到 OBS，之後改設定會自動更新。  
在 OBS 裡，或網址帶有下面任何一個參數時，只會顯示倒數畫面。要在 OBS 停駐視窗開設定頁，網址加上 `?obs=0`。

## OBS 設定
字體預設 `Noto Sans JP`，若畫面上字體出現問題，請右鍵進屬性 → 更新當前頁面快取  
  
字體、顏色和大小可以在設定頁調整，也可以用自訂 CSS
```css
@import url('https://fonts.googleapis.com/css2?family=Roboto+Mono&display=swap');
html, body { 
    font-family: 'Roboto Mono', monospace; 
}
:root {
    --timer-font-color: #ffffff;
    --timer-outline-color: #202020;
}
```

## 網址參數
| qs | 說明 | 預設 |
| --- | --- | --- |
| `y` | 指定年份 | 明年 |
| `end` | 結束訊息，`[y]` 會換成年份 | `🎉 [y] 新年快樂！` |
| `color` | 文字顏色，例如 `%23ff0000` | `#ffffff` |
| `outline` | 外框顏色 | `#202020` |
| `font` | 字體名稱 | `Noto Sans JP` |
| `size` | 字體大小，單位可以是 px、%、rem | `50` |

## 使用方式
於網址後方加上上方提供的 `qs` (query string)  
`?y=2028` → 設定結束年份為 `2028`

`?end=Happy New Year!&y=2026` → 設定結束年份為 `2026` 並且結束訊息為 `Happy New Year!`。  
> 由於 2026 倒數已經結束了，所以會直接顯示 `Happy New Year!`，可以用這個方式來預覽結束訊息。
