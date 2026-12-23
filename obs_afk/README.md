# 小工具-暫離畫面
[`https://tools.nekolive.net/obs_afk`](https://tools.nekolive.net/obs_afk)  

打開網址就能調整設定，儲存後把頁面上的 OBS 網址貼到瀏覽器來源。

## OBS 設定
建議寬度 `1920`  
建議高度 `1080`  
逐字淡入的字體預設是 `俐方體11號`，畫面上的字體有問題時，在來源的屬性按「重新整理目前頁面的快取」。

自訂 CSS
```css
@import url('https://fonts.googleapis.com/css2?family=Roboto+Mono&display=swap');
.subtitle, .char { 
    font-family: 'Roboto Mono', monospace; 
}
```

## 網址參數
不連雲端時，可以把設定寫在網址後面，例如 `?text=暫時離開&subtitle=我去偷睡覺`。

| 參數 | 說明 | 預設 |
| --- | --- | --- |
| `text` | 主要文字 | `離席中...` |
| `subtitle` | 副標文字 | `Be right back...` |
| `style` | `fade` 逐字淡入，`scifi` 復古終端機 | `fade` |
| `font` | 字體名稱，空白是樣式預設的字體 | 空白 |
| `size` | 大小，`100%` 是原本的大小 | `100%` |
| `scifiColor` | 復古終端機的主題顏色，格式是 `#RRGGBB`（網址裡的 `#` 要寫成 `%23`） | `#91beff` |
