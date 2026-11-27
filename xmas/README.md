# 小工具-聖誕節倒數計時可設定資料
[`https://tools.nekolive.net/xmas`](https://tools.nekolive.net/xmas)  

## OBS 設定
字體預設 `Noto Sans JP`，若畫面上字體出現問題，請右鍵進屬性 → 更新當前頁面快取  
  
自訂 CSS
```css
@import url('https://fonts.googleapis.com/css2?family=Roboto+Mono&display=swap');
html, body { 
    font-family: 'Roboto Mono', monospace; 
}
```

## 指定年份
qs: `y`  
預設：`今年`（過了 12/25 會自動換成明年）

## 結束訊息
qs: `end`  
預設：`🎄 聖誕快樂！`  
備註：可以用 `[y]` 帶入指定年份。

## 使用方式
於網址後方加上上方提供的 `qs` (query string)  
`?y=2027` → 倒數到 `2027` 年的聖誕節

`?end=Merry Christmas [y]!&y=2025` → 倒數到 `2025` 年的聖誕節，結束訊息為 `Merry Christmas 2025!`。  
> 由於 2025 的聖誕節已經過了，所以會直接顯示結束訊息，可以用這個方式來預覽結束訊息。
