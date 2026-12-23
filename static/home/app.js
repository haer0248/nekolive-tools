(function () {
    'use strict';

    const { el, icon } = window.NekoUI;
    const nextYear = new Date().getFullYear() + 1;

    const SECTIONS = [{
        title: 'OBS 畫面',
        items: [
            ['/clock/', 'clock', '時鐘', '好幾種樣式的時鐘和日期。'],
            ['/digital-time/', 'stopwatch', '七段顯示器時鐘', '電子鐘樣式的時間，可以改顏色和透明度。'],
            ['/obs/', 'input-cursor-text', '打字機文字', '一個字一個字打出來再刪掉。'],
            ['/obs_marquee/', 'arrow-left-right', '跑馬燈', '上方或下方的橫幅跑馬燈，可以顯示時鐘。'],
            ['/scroll-text/', 'card-text', '滾動字幕', '多行文字輪流滑入滑出，適合放公告。'],
            ['/custom-text/', 'type', '自訂文字', '可以加外框、陰影和背景的文字。'],
            ['/obs_afk/', 'cup-hot', '暫離畫面', '離開座位時的提示畫面。'],
            ['/obs_dvd/', 'disc', 'DVD 彈跳文字', '文字像螢幕保護程式一樣彈來彈去。'],
            ['/fogeffect/dock.html', 'cloud-fog2', '互動迷霧', '畫面蓋上一層迷霧，用滑鼠擦開。']
        ]
    }, {
        title: '倒數計時',
        items: [
            ['/countdown/', 'hourglass-split', '翻牌倒數計時', '倒數跨年或自訂時間，可以每年重複。'],
            ['/custom_timer/', 'alarm', '純文字倒數', '倒數到指定時間，只顯示一行文字。'],
            ['/years/', 'calendar-event', `${nextYear} 倒數`, '一行文字倒數到新的一年。'],
            ['/newyear-countdown/', 'stars', '跨年倒數（煙火）', '最後十秒放大倒數，然後放煙火。'],
            ['/xmas-countdown/', 'tree', '聖誕節倒數', '下雪、燈飾、卡片等好幾種樣式。'],
            ['/xmas/', 'gift', '聖誕節倒數（純文字）', '一行文字倒數到聖誕節。']
        ]
    }, {
        title: '其他工具',
        items: [
            ['/twitch-lottery/', 'trophy', 'Twitch 訂閱者抽獎', '匯入訂閱名單、設定加權，抽出得獎名單。'],
            ['/superchat-card/', 'chat-square-heart', '留言卡片產生器', '輸入名稱、金額和留言，產生卡片圖片。'],
            ['/riot-game-point-calculator/', 'controller', 'Riot 遊戲幣計算機', '算出最便宜的購買組合。'],
            ['/inventory/', 'box-seam', '庫存與利潤計算', '輸入庫存、成本和售價，算出淨利。'],
            ['/unix-and-date/', 'calendar2-week', 'Unix 時間', '顯示目前的 Unix 時間和日期。']
        ]
    }, {
        title: '其他服務',
        items: [
            ['https://offline-app-update.nekolive.net/', 'download', '離線版工具箱', '資料只存在自己的電腦，不使用雲端。'],
            ['https://nekolive.net/', 'heart', 'Nekolive', '創作者斗內平台。'],
            ['https://songlist.nekolive.net/', 'music-note-list', '歌單 Songlist', '直播點歌歌單。'],
            ['https://track.nekolive.net/', 'broadcast', 'OBS Track', '在 OBS 顯示正在播放的歌曲。']
        ]
    }];

    document.getElementById('tools').append(...SECTIONS.map((section) => el('section', { class: 'section' },
        el('h2', { class: 'section-title' }, section.title),
        el('div', { class: 'card-grid' }, section.items.map(([href, name, title, text]) => {
            const external = href.startsWith('https:');
            const mark = icon(name);
            mark.classList.add('tool-card-icon');
            return el('a', { class: 'tool-card card', href, target: external ? '_blank' : null, rel: external ? 'noopener' : null },
                mark, el('span', { class: 'tool-card-text' }, el('strong', null, title), el('span', null, text)));
        })))));
})();
