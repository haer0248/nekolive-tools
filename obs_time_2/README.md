# 小工具-時間可設定資料
[`https://tools.nekolive.net/obs_time_2`](https://tools.nekolive.net/obs_time_2)  
用一般瀏覽器打開會看到預覽，在 OBS 裡只會顯示時鐘。  

想用設定頁調整，請到 [`https://tools.nekolive.net/clock/`](https://tools.nekolive.net/clock/) 選「日期＋時間」。這個舊網址會繼續保留。

## OBS 設定
建議高度 `80`  
建議寬度 `最低600` 若有設定下方星期 `最低700`  
字體預設 `Roboto Mono`，若畫面上字體出現問題，請右鍵進屬性 → 更新當前頁面快取  
  
自訂 CSS
```css
@import url('https://fonts.googleapis.com/css2?family=Roboto+Mono&display=swap');
html, body { 
    font-family: 'Roboto Mono', monospace; 
}
```

## 星期
qs: `week`  
沒有加這個參數就不顯示星期。  
|參數|資料|
|----|----|
|en|Mon, Tue, Wed|
|tw|一、二、三|
|jp|月、火、水|

## 背景透明度
qs: `opacity`  
請輸入 0 到 10 的數字，預設 `4`  
透明度計算，若輸入 5 = `5 / 10 = 0.5`  
使用 `none` 來取消背景

## 字體和大小
qs: `font`、`size`  
`font` 填字體名稱，`size` 填百分比，例如 `?size=150%25` 是 150%（`%` 在網址裡要寫成 `%25`）

## 使用方式
於網址後方加上上方提供的 `qs` (query string)  
`?week=en&opacity=5` → 顯示周 (英文)，透明度為 0.5  
`?opacity=5` → 透明度為 0.5
