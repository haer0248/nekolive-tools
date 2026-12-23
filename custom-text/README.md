# 小工具-自訂文字
[`https://tools.nekolive.net/custom-text`](https://tools.nekolive.net/custom-text)  

顯示固定的文字，可以加外框、陰影和背景，也可以自己寫 HTML。HTML 裡的程式碼（JavaScript）不會執行。`https://` 開頭的圖片和影片可以關掉，匯入別人的設定後會先關著。

## 自訂 CSS
`#wrap` 是整塊文字（背景也在這裡），`#content` 是文字內容。自訂 HTML 也會套用同一份 CSS。
```css
#wrap {
    font-variant-numeric: tabular-nums;
}
```
