(function (global) {
    "use strict";

    var W = 1920,
        H = 1080;
    var MASK_W = 960,
        MASK_H = 540;
    var MASK_PREFIX = "data:image/png;base64,";
    var MASK_MAX_LENGTH = 4 * 1024 * 1024;
    var DEFAULTS = { size: 120, hardness: 50, density: 50, direction: 22, speed: 25, recover: 0 };
    var LIMITS = { size: [10, 600], hardness: [0, 100], density: [0, 100], direction: [0, 360], speed: [0, 100], recover: [0, 3] };
    function clean(raw) {
        var out = {};
        Object.keys(DEFAULTS).forEach(function (key) {
            var has = !!raw && typeof raw === "object" && Object.prototype.hasOwnProperty.call(raw, key);
            var value = has ? parseFloat(raw[key]) : NaN;
            out[key] = isFinite(value) ? Math.round(Math.min(LIMITS[key][1], Math.max(LIMITS[key][0], value))) : DEFAULTS[key];
        });
        return out;
    }

    function makeCloudNoise(size, octaves) {
        var canvas = document.createElement("canvas");
        canvas.width = canvas.height = size;
        var ctx = canvas.getContext("2d");
        var img = ctx.createImageData(size, size);
        var data = img.data;
        var smooth = function (t) {
            return t * t * (3 - 2 * t);
        };
        var makeGrid = function (p) {
            var g = new Float32Array(p * p);
            for (var i = 0; i < g.length; i++) g[i] = Math.random() * 2 - 1;
            return g;
        };
        var sample = function (x, y, g, p) {
            var xi = Math.floor(x) % p;
            var yi = Math.floor(y) % p;
            var xf = x - Math.floor(x);
            var yf = y - Math.floor(y);
            var tx = smooth(xf);
            var ty = smooth(yf);
            var x1 = (xi + 1) % p;
            var y1 = (yi + 1) % p;
            var a = g[yi * p + xi],
                b = g[yi * p + x1];
            var c = g[y1 * p + xi],
                d = g[y1 * p + x1];
            var ab = a + (b - a) * tx;
            var cd = c + (d - c) * tx;
            return ab + (cd - ab) * ty;
        };
        var layers = [];
        for (var o = 0; o < octaves; o++) {
            var p = 4 << o;
            layers.push({ p: p, g: makeGrid(p) });
        }
        for (var y = 0; y < size; y++) {
            for (var x = 0; x < size; x++) {
                var v = 0,
                    amp = 1,
                    total = 0;
                for (var li = 0; li < layers.length; li++) {
                    var l = layers[li];
                    v += sample((x / size) * l.p, (y / size) * l.p, l.g, l.p) * amp;
                    total += amp;
                    amp *= 0.5;
                }
                v = v / total / 2 + 0.5;
                v = Math.pow(v, 1.4);
                var idx = (y * size + x) * 4;
                data[idx] = data[idx + 1] = data[idx + 2] = 255;
                data[idx + 3] = Math.round(v * 255);
            }
        }
        ctx.putImageData(img, 0, 0);
        return PIXI.Texture.from(canvas);
    }

    function create(container, options) {
        options = options || {};
        var send = options.send || function () {};

        var app = new PIXI.Application({
            width: W,
            height: H,
            backgroundAlpha: 0,
            antialias: true,
            resolution: 1,
            powerPreference: "high-performance",
        });
        container.appendChild(app.view);

        function resize() {
            var aspect = W / H;
            var ww = container.clientWidth || window.innerWidth;
            var wh = container.clientHeight || window.innerHeight;
            var cw, ch;
            if (ww / wh > aspect) {
                ch = wh;
                cw = wh * aspect;
            } else {
                cw = ww;
                ch = ww / aspect;
            }
            app.view.style.width = cw + "px";
            app.view.style.height = ch + "px";
        }
        resize();
        window.addEventListener("resize", resize);
        if (typeof ResizeObserver !== "undefined") {
            new ResizeObserver(resize).observe(container);
        }

        var fogMask = PIXI.RenderTexture.create({ width: W, height: H, scaleMode: PIXI.SCALE_MODES.LINEAR });
        var noiseTex = makeCloudNoise(512, 5);

        var fogBase = new PIXI.Graphics();
        fogBase.beginFill(0xeaf2ff, 1);
        fogBase.drawRect(0, 0, W, H);
        fogBase.endFill();

        var fogNoise = new PIXI.TilingSprite(noiseTex, W, H);
        fogNoise.tint = 0xeaf2ff;
        fogNoise.tileScale.set(3);

        var fogContainer = new PIXI.Container();
        fogContainer.addChild(fogBase);
        fogContainer.addChild(fogNoise);

        var maskSprite = new PIXI.Sprite(fogMask);
        maskSprite.renderable = false;
        app.stage.addChild(maskSprite);
        fogContainer.mask = maskSprite;
        app.stage.addChild(fogContainer);

        var settings = clean(null);

        function applyDensity() {
            var d = settings.density / 100;
            fogBase.alpha = d * d * 0.9;
            fogNoise.alpha = d * 0.85;
        }

        var SPEED_K = 0.012;
        app.ticker.add(function (d) {
            if (settings.speed <= 0) return;
            var ang = (settings.direction * Math.PI) / 180;
            var v = settings.speed * SPEED_K;
            fogNoise.tilePosition.x += Math.cos(ang) * v * d;
            fogNoise.tilePosition.y += Math.sin(ang) * v * d;
        });

        var fillRect = new PIXI.Graphics();
        function fillMask(alpha, clear) {
            fillRect.clear();
            fillRect.beginFill(0xffffff, alpha);
            fillRect.drawRect(0, 0, W, H);
            fillRect.endFill();
            app.renderer.render(fillRect, { renderTexture: fogMask, clear: !!clear });
        }
        fillMask(1, true);

        var brush = new PIXI.Sprite(PIXI.Texture.WHITE);
        brush.anchor.set(0.5);
        brush.blendMode = PIXI.BLEND_MODES.ERASE;

        var currentBrushTexture = null;
        function rebuildBrush() {
            var radius = Math.max(5, settings.size);
            var h = settings.hardness / 100;
            var blurPx = (1 - h) * radius * 0.85;
            var innerR = Math.max(1, radius - blurPx);
            var pad = Math.ceil(blurPx * 2.5) + 2;
            var sz = Math.ceil((radius + pad) * 2);
            var c = document.createElement("canvas");
            c.width = c.height = sz;
            var g = c.getContext("2d");
            var cx = sz / 2,
                cy = sz / 2;
            if (blurPx > 0.5) g.filter = "blur(" + blurPx + "px)";
            g.fillStyle = "#ffffff";
            g.beginPath();
            g.arc(cx, cy, innerR, 0, Math.PI * 2);
            g.fill();
            g.filter = "none";

            var tex = PIXI.Texture.from(c);
            brush.texture = tex;
            if (currentBrushTexture) currentBrushTexture.destroy(true);
            currentBrushTexture = tex;
        }
        rebuildBrush();
        applyDensity();

        function eraseAt(x, y) {
            brush.position.set(x, y);
            app.renderer.render(brush, { renderTexture: fogMask, clear: false });
        }

        var redrawCursor = function () {};
        function setSettings(raw) {
            var next = clean(raw);
            var brushChanged = next.size !== settings.size || next.hardness !== settings.hardness;
            settings = next;
            if (brushChanged) rebuildBrush();
            applyDensity();
            redrawCursor();
        }
        function exportMask() {
            var full = app.renderer.extract.canvas(fogMask);
            var small = document.createElement("canvas");
            small.width = MASK_W;
            small.height = MASK_H;
            small.getContext("2d").drawImage(full, 0, 0, MASK_W, MASK_H);
            return small.toDataURL("image/png");
        }

        function importMask(url) {
            if (typeof url !== "string" || url.length > MASK_MAX_LENGTH || url.slice(0, MASK_PREFIX.length) !== MASK_PREFIX) return;
            var img = new Image();
            img.onload = function () {
                var small = document.createElement("canvas");
                small.width = MASK_W;
                small.height = MASK_H;
                small.getContext("2d").drawImage(img, 0, 0, MASK_W, MASK_H);
                var texture = PIXI.Texture.from(small);
                var sprite = new PIXI.Sprite(texture);
                sprite.width = W;
                sprite.height = H;
                app.renderer.render(sprite, { renderTexture: fogMask, clear: true });
                sprite.destroy();
                texture.destroy(true);
            };
            img.src = url;
        }

        var recoverPerSec = [0, 0.035, 0.13, 0.45];
        var FLUSH_THRESHOLD = 0.01;
        var recoverAccum = 0;
        var strokeActive = false;
        var remoteStrokeUntil = 0;
        app.ticker.add(function (delta) {
            if (strokeActive || performance.now() < remoteStrokeUntil) {
                recoverAccum = 0;
                return;
            }
            var r = recoverPerSec[settings.recover] || 0;
            if (r <= 0) {
                recoverAccum = 0;
                return;
            }
            recoverAccum += r * (delta / 60);
            if (recoverAccum >= FLUSH_THRESHOLD) {
                fillMask(Math.min(recoverAccum, 1), false);
                recoverAccum = 0;
            }
        });
        var lastPos = null;
        var lastStamp = null;
        function getStepFactor() {
            return 0.25 + (1 - settings.hardness / 100) * 0.35;
        }
        function stampMaybe(x, y) {
            var minDist = settings.size * getStepFactor();
            if (lastStamp) {
                var dd = Math.hypot(x - lastStamp.x, y - lastStamp.y);
                if (dd < minDist) return;
            }
            eraseAt(x, y);
            lastStamp = { x: x, y: y };
            send("stroke", { x: x, y: y });
        }
        function strokeTo(p) {
            if (lastPos) {
                var dx = p.x - lastPos.x,
                    dy = p.y - lastPos.y;
                var dist = Math.hypot(dx, dy);
                var step = Math.max(2, settings.size * getStepFactor());
                var steps = Math.max(1, Math.ceil(dist / step));
                for (var i = 1; i <= steps; i++) {
                    var t = i / steps;
                    stampMaybe(lastPos.x + dx * t, lastPos.y + dy * t);
                }
            } else {
                stampMaybe(p.x, p.y);
            }
            lastPos = p;
        }
        function resetStroke() {
            lastPos = null;
            lastStamp = null;
        }

        if (options.interactive) {
            var canvas = app.view;
            canvas.style.touchAction = "none";
            canvas.style.cursor = "none";

            var cursorRing = new PIXI.Graphics();
            cursorRing.visible = false;
            app.stage.addChild(cursorRing);
            var cursorX = 0,
                cursorY = 0;

            redrawCursor = drawCursor;
            function drawCursor() {
                cursorRing.clear();
                if (!cursorRing.visible) return;
                var r = settings.size;
                cursorRing.lineStyle(3, 0x000000, 0.55);
                cursorRing.drawCircle(cursorX, cursorY, r);
                cursorRing.lineStyle(1.5, 0xffffff, 0.95);
                cursorRing.drawCircle(cursorX, cursorY, r);
                var h = settings.hardness / 100;
                var innerR = r * (1 - (1 - h) * 0.85);
                if (innerR > 4 && innerR < r - 2) {
                    cursorRing.lineStyle(1, 0xffffff, 0.35);
                    cursorRing.drawCircle(cursorX, cursorY, innerR);
                }
                cursorRing.lineStyle(0);
                cursorRing.beginFill(0xffffff, 0.9);
                cursorRing.drawCircle(cursorX, cursorY, 2);
                cursorRing.endFill();
            }

            function getPos(e) {
                var rect = canvas.getBoundingClientRect();
                var sx = W / rect.width;
                var sy = H / rect.height;
                return { x: (e.clientX - rect.left) * sx, y: (e.clientY - rect.top) * sy };
            }
            var heartbeat = 0;
            function setActive(active) {
                strokeActive = active;
                clearInterval(heartbeat);
                send("strokeState", { active: active });
                if (active) {
                    heartbeat = setInterval(function () {
                        send("strokeState", { active: true });
                    }, 1000);
                }
            }

            canvas.addEventListener("pointerdown", function (e) {
                if (e.button !== 0) return;
                setActive(true);
                resetStroke();
                try {
                    canvas.setPointerCapture(e.pointerId);
                } catch (err) {
                    lastPos = null;
                }
                strokeTo(getPos(e));
            });
            canvas.addEventListener("pointermove", function (e) {
                var p = getPos(e);
                cursorX = p.x;
                cursorY = p.y;
                cursorRing.visible = true;
                drawCursor();
                if (!strokeActive) return;
                strokeTo(p);
            });
            function endStroke(e) {
                if (!strokeActive) return;
                setActive(false);
                resetStroke();
                try {
                    canvas.releasePointerCapture(e.pointerId);
                } catch (err) {
                    lastPos = null;
                }
            }
            canvas.addEventListener("pointerup", endStroke);
            canvas.addEventListener("pointercancel", endStroke);
            canvas.addEventListener("pointerenter", function (e) {
                var p = getPos(e);
                cursorX = p.x;
                cursorY = p.y;
                cursorRing.visible = true;
                drawCursor();
            });
            canvas.addEventListener("pointerleave", function () {
                lastPos = null;
                cursorRing.visible = false;
                drawCursor();
            });
        }
        var MASK_WAIT_MS = 4000;
        var REMOTE_STROKE_MS = 3000;
        var ready = false;
        var waitingUntil = 0;

        function requestMask() {
            waitingUntil = performance.now() + MASK_WAIT_MS;
            send("maskRequest", {});
            setTimeout(function () {
                ready = true;
            }, MASK_WAIT_MS);
        }

        function pushMask() {
            send("mask", { image: exportMask(), force: true });
        }

        function fill(alpha) {
            waitingUntil = 0;
            ready = true;
            fillMask(alpha, true);
            send("fillMask", { alpha: alpha });
        }

        function receive(type, data) {
            if (!data || typeof data !== "object") return;
            if (type === "stroke") {
                if (!Number.isFinite(data.x) || !Number.isFinite(data.y)) return;
                if (performance.now() < remoteStrokeUntil) remoteStrokeUntil = performance.now() + REMOTE_STROKE_MS;
                eraseAt(data.x, data.y);
            } else if (type === "strokeState") {
                remoteStrokeUntil = data.active === true ? performance.now() + REMOTE_STROKE_MS : 0;
            } else if (type === "fillMask") {
                waitingUntil = 0;
                fillMask(data.alpha === 0 ? 0 : 1, true);
            } else if (type === "maskRequest") {
                if (ready) send("mask", { image: exportMask() });
            } else if (type === "mask") {
                if (data.force !== true && performance.now() > waitingUntil) return;
                waitingUntil = 0;
                ready = true;
                importMask(data.image);
            }
        }

        return {
            setSettings: setSettings,
            fill: fill,
            receive: receive,
            requestMask: requestMask,
            pushMask: pushMask,
        };
    }

    global.FogEngine = { DEFAULTS: DEFAULTS, LIMITS: LIMITS, clean: clean, create: create };
})(window);
