
(() => {
  'use strict';
  const T = window.PelagiaI18n || null;

  const film=false;
  if(film){let q=2388491;Math.random=()=>{q=(Math.imul(q,1664525)+1013904223)>>>0;return q/4294967296}}
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const rand = (a = 1) => Math.random() * a;
  // 迁移光束的彩虹色组：薄荷 → 冰青 → 天蓝 → 蓝紫 → 玫粉 → 蜜桃金（粉彩、偏冷，柔而不刺眼）
  const BEAM_HUES = [
    [130, 255, 208], [110, 250, 238], [108, 228, 255], [110, 200, 255],
    [124, 174, 255], [150, 150, 255], [184, 140, 255], [226, 130, 255],
    [255, 128, 235], [255, 140, 196], [255, 170, 150], [255, 205, 130],
  ];
  function gauss() {
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
  }

  let canvas = document.getElementById('scene');

  let W = 0, H = 0, DPR = 1;

  // ---------- 冷色调调色板：每个色阶一张光点贴图（亮核近白，光晕带色） ----------
  // 0 → 9：冰白青 → 蓝 → 深蓝紫；10 → 12：点缀用的高饱和冷色（青、电光蓝、紫）
  const PALETTE = [
    { h: 195, s: 0.14 }, { h: 196, s: 0.38 }, { h: 198, s: 0.62 }, { h: 204, s: 0.78 },
    { h: 212, s: 0.84 }, { h: 220, s: 0.85 }, { h: 230, s: 0.84 }, { h: 240, s: 0.82 },
    { h: 250, s: 0.80 }, { h: 260, s: 0.76 },
    { h: 190, s: 0.95 }, { h: 222, s: 0.95 }, { h: 268, s: 0.85 },
  ];
  function makeSprite(h, s) {
    const size = 64;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    const sat = Math.round(s * 100);
    const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grd.addColorStop(0.00, `hsla(${h}, ${Math.round(sat * 0.45)}%, 97%, 1)`);
    grd.addColorStop(0.09, `hsla(${h}, ${Math.round(sat * 0.45)}%, 97%, 1)`);
    grd.addColorStop(0.17, `hsla(${h}, ${sat}%, 80%, 0.74)`);
    grd.addColorStop(0.26, `hsla(${h}, ${sat}%, 64%, 0.28)`);
    grd.addColorStop(0.40, `hsla(${h}, ${sat}%, 56%, 0.07)`);
    grd.addColorStop(0.62, `hsla(${h}, ${sat}%, 52%, 0.012)`);
    grd.addColorStop(1.00, `hsla(${h}, ${sat}%, 50%, 0)`);
    g.fillStyle = grd;
    g.fillRect(0, 0, size, size);
    return c;
  }
  const sprites = PALETTE.map((p) => makeSprite(p.h, p.s));sprites.push(makeSprite(35,.99));

  // 宽银幕变形光晕（横向一条细光带）：顶部星星的科幻式镜头光斑
  function makeFlare(){
    const c = document.createElement('canvas');
    c.width = 256; c.height = 16;
    const g = c.getContext('2d');
    const grd = g.createLinearGradient(0, 0, 256, 0);
    grd.addColorStop(0.00, 'rgba(140, 190, 255, 0)');
    grd.addColorStop(0.30, 'rgba(150, 200, 255, 0.20)');
    grd.addColorStop(0.50, 'rgba(238, 250, 255, 0.95)');
    grd.addColorStop(0.70, 'rgba(150, 200, 255, 0.20)');
    grd.addColorStop(1.00, 'rgba(140, 190, 255, 0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 16);
    g.globalCompositeOperation = 'destination-in';   // 垂直方向收出羽化边缘
    const vg = g.createLinearGradient(0, 0, 0, 16);
    vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vg.addColorStop(0.5, 'rgba(0, 0, 0, 1)');
    vg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = vg;
    g.fillRect(0, 0, 256, 16);
    return c;
  }
  const flareSprite=makeFlare();

  // ---------- 银河背景：沿一条斜带聚集 + 少量散星，缓慢浮动 ----------
  let galaxy = [];
  function buildGalaxy() {
    galaxy = [];
    const cx = W / 2, cy = H / 2;
    const unit = Math.max(W, H);
    const ang = -0.36;
    const ax = Math.cos(ang), ay = Math.sin(ang);
    const bx = -ay, by = ax;
    const N = Math.round(860 * clamp(unit / 900 + 0.45, 0.55, 1.6));

    for (let i = 0; i < N; i++) {
      let along, perp, bright;
      if (Math.random() < 0.78) {
        along = (Math.random() * 2 - 1) * unit * 0.85;
        perp = gauss() * unit * (0.035 + Math.random() * 0.06);
        bright = 0.34 + 0.62 * Math.random() * Math.exp(-Math.abs(perp) / (unit * 0.12));
      } else {
        along = (Math.random() * 2 - 1) * unit * 0.85;
        perp = (Math.random() * 2 - 1) * unit * 0.85;
        bright = 0.16 + 0.36 * Math.random();
      }
      const spd = 10 + Math.random() * 24;
      galaxy.push({
        x: cx + ax * along + bx * perp,
        y: cy + ay * along + by * perp,
        r: 0.6 + Math.random() * 1.7 + (Math.random() < 0.07 ? 1.5 : 0),
        a: bright,
        ci: Math.random() < 0.12 ? 1 : 3 + Math.floor(Math.random() * 7),
        ph: rand(TAU),
        tw: 0.4 + Math.random() * 1.6,
        vx: ax * spd + (Math.random() - 0.5) * 6,
        vy: ay * spd + (Math.random() - 0.5) * 6,
        nx: bx, ny: by,
        curl: 8 + Math.random() * 18,
        cf: 0.3 + Math.random() * 0.55,
        wob: 3 + Math.random() * 8,
        wf: 0.25 + Math.random() * 0.65,
      });
    }
  }
  function wrapGalaxy(g) {
    const M = Math.max(W, H) * 0.18;
    const spanX = W + 2 * M, spanY = H + 2 * M;
    if (g.x < -M) g.x += spanX; else if (g.x > W + M) g.x -= spanX;
    if (g.y < -M) g.y += spanY; else if (g.y > H + M) g.y -= spanY;
  }

  // ---------- 雪花：自上而下飘落，按远近分前后两层 ----------
  let snow = [];
  function buildSnow() {
    snow = [];
    const N = Math.round(200 * clamp(Math.min(W, H) / 800 + 0.35, 0.55, 1.5));
    for (let i = 0; i < N; i++) {
      const depth = Math.random();                    // 0 = 远处, 1 = 近处
      snow.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 0.65 + Math.pow(depth, 1.7) * 2.3,
        a: 0.22 + depth * 0.5,
        ci: Math.random() < 0.55 ? 0 : 1,
        vy: 12 + depth * 38 + Math.random() * 12,
        vx: (Math.random() - 0.5) * 9,
        sway: 6 + Math.random() * 14 + depth * 12,
        sf: 0.35 + Math.random() * 0.85,
        ph: rand(TAU),
        tw: 0.5 + Math.random() * 1.4,
        front: depth > 0.55,
      });
    }
    // 暴风雪备用粒子：Silent 模式静止隐身，Dynamic 模式高速横扫（alpha 随风暴强度淡入）
    const extra = Math.round(N * 1.50);
    for (let i = 0; i < extra; i++) {
      const depth = 0.35 + Math.random() * 0.65;
      snow.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 0.55 + Math.pow(depth, 1.6) * 1.9,
        a: 0.30 + depth * 0.55,
        ci: Math.random() < 0.7 ? 0 : 1,
        vy: 40 + depth * 110 + Math.random() * 40,
        vx: 180 + Math.random() * 260,       // 天生横向速度大，雪痕斜着横扫
        sway: 4 + Math.random() * 8,
        sf: 0.5 + Math.random() * 1.1,
        ph: rand(TAU),
        tw: 0.6 + Math.random() * 1.6,
        front: depth > 0.45,
        so: true,
      });
    }
  }
  function updateSnow(dt, t) {
    const gust = (Math.sin(t * 0.9) + Math.sin(t * 1.7 + 1.3)) * 0.5;   // -1 ~ 1 阵风
    windG = gust;
    const wind = (Math.sin(t * 0.23) * 9 + 4) * (1 + bstorm * 6) + gust * bstorm * 110;
    const fallMul = 1 + bstorm * 4.2;
    for (const s of snow) {
      if(s.so&&bstorm<.004)continue;
      const k = s.so ? Math.min(1.75, bstorm) : 1;   // 暴风雪粒子的移动量跟随实际吹雪力度
      const beat = 1 + 0.6 * musicPulse;     // 雪速踩拍：拍点上整体提速
      const ox = s.x, oy = s.y;
      // 下落进度 0（顶）→ 1（底）：越落越快，模拟重力加速
      const pr = clamp((s.y + 30) / (H + 60), 0, 1);
      s.pr = pr;
      const accel = 0.45 + 1.55 * pr * pr;
      s.y += s.vy * (s.so ? (1 + bstorm * 3.0) : fallMul) * accel * k * beat * dt;
      s.x += (s.vx * k * beat + wind * (0.4 + s.r * 0.2) * (s.so ? 2.4 : 1) * beat) * dt;
      if (s.so) {
        s.mx = (s.x - ox) * (3.4 / Math.max(.4,60*dt));             // 本帧位移放大后作为拖尾向量
        s.my = (s.y - oy) * (3.4 / Math.max(.4,60*dt));
      }
      if (s.y > H + 30) {
        s.y = -30;
        s.x = Math.random() * W;
      }
      if (s.x < -40) s.x += W + 80;
      else if (s.x > W + 40) s.x -= W + 80;
    }
    updateDust(dt, t);
  }
  function drawSnow(front, t) {
    for (const s of snow) {
      if(s.front!==front||(s.so&&bstorm<.012))continue;
      const px = s.x + Math.sin(t * s.sf + s.ph) * s.sway;
      const py = s.y;
      // 边下落边消散：下沉到画面下段时颗粒缩小、透明度渐隐
      const pr = s.pr || 0;
      const dv = clamp((pr - 0.60) / 0.40, 0, 1);
      const dissolve = 1 - dv * dv * (3 - 2 * dv);
      const d = s.r * (film?14:10) * (1 - 0.28 * pr * pr);
      if (px < -d || px > W + d || py < -d || py > H + d) continue;
      let a = s.a * (0.72 + 0.28 * Math.sin(t * s.tw + s.ph)) * dissolve;
      if (s.so) a *= Math.min(1, bstorm);    // 暴风雪粒子随实际吹雪力度显隐
      if (a <= 0.01) continue;
      ctx.globalAlpha = Math.min(1, a);
      // 暴风雪粒子的运动拖影：从尾部透明渐变到头部的细光痕
      if (s.so && bstorm > 0.15 && s.mx) {
        const m2 = s.mx * s.mx + s.my * s.my;
        if (m2 > 6) {
          const tx = px - s.mx, ty = py - s.my;
          tailLine(tx,ty,px,py,Math.max(1,s.r*.85),(.24+.26*musicPulse)*a*a,false);

        }
      }
      ctx.drawImage(sprites[s.ci], px - d / 2, py - d / 2, d, d);
    }
  }

  // ---------- 冰尘微粒：被风卷着高速掠过的细碎颗粒，让风暴里有"沙砾"的体感 ----------
  let dust = [];
  function buildDust() {
    dust = [];
    const N = Math.round(120 * clamp(Math.min(W, H) / 800 + 0.35, 0.55, 1.5));
    for (let i = 0; i < N; i++) {
      dust.push({
        x: Math.random() * W,
        y: Math.random() * H,
        vx: 280 + Math.random() * 560,
        vy: 16 + Math.random() * 96,
        r: 0.45 + Math.random() * 1.05,
        a: 0.26 + Math.random() * 0.5,
        ci: Math.random() < 0.55 ? 0 : 1,
        tw: 1.4 + Math.random() * 2.8,
        ph: rand(TAU),
        wob: 2 + Math.random() * 6,
        wf: 0.8 + Math.random() * 1.6,
        front: Math.random() < 0.35,
      });
    }
  }
  function updateDust(dt, t) {
    if (storm <= 0.02) return;
    const k = Math.min(1.85, bstorm) * (0.8 + 0.35 * windG) * (1 + 0.45 * musicPulse);
    for (const d of dust) {
      d.x += d.vx * k * dt;
      d.y += d.vy * k * dt;
      if (d.x > W + 30) {
        d.x = -30 - Math.random() * 80;
        d.y = Math.random() * H;
      }
      if (d.y > H + 30) d.y -= H + 60;
    }
  }
  function drawDust(front, t) {
    if (storm <= 0.02) return;
    for (const d of dust) {
      if (d.front !== front) continue;
      const px = d.x;
      const py = d.y + Math.sin(t * d.wf + d.ph) * d.wob;
      const dd = d.r * 7.0;
      if (px < -dd * 2 || px > W + dd * 2 || py < -dd || py > H + dd) continue;
      const a = d.a * Math.min(1, bstorm) * (0.45 + 0.55 * Math.sin(t * d.tw + d.ph)) * (0.70 + 0.60 * musicPulse);
      if (a <= 0.015) continue;
      const tail = 10 + d.r * 14;
      const ty = py - tail * (d.vy / d.vx);
      tailLine(px-tail,ty,px,py,Math.max(.7,d.r*.7),.55*a,true);

      ctx.globalAlpha = Math.min(1, a);
      ctx.drawImage(sprites[d.ci], px - dd / 2, py - dd / 2, dd, dd);
    }
  }

  // ---------- 流星：偶尔沿银河带方向划过的亮痕，带渐隐彗尾 ----------
  const meteors = [];
  function updateMeteors(dt) {
    if (meteors.length < 2 && Math.random() < dt / 8) {
      const ang = -0.36 + (Math.random() - 0.5) * 0.3;
      const sp = Math.max(W, H) * (0.55 + Math.random() * 0.4);
      meteors.push({
        x: Math.random() * W * 1.3 - W * 0.35,
        y: Math.random() * H * 0.55,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        life: 0,
        ttl: 1.0 + Math.random() * 0.7,
      });
    }
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i];
      m.life += dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.life > m.ttl) meteors.splice(i, 1);
    }
  }
  function drawMeteors(offX, offY) {
    for (const m of meteors) {
      const k = clamp(m.life / m.ttl, 0, 1);
      const fade = Math.sin(k * Math.PI);
      if (fade <= 0.02) continue;
      const tail = 0.16 + k * 0.12;
      const hx = m.x + offX, hy = m.y + offY;
      const tx = hx - m.vx * tail, ty = hy - m.vy * tail;
      if(gpu)gpu.segment(tx,ty,hx,hy,1.3,[.78,.905,1,1],.76*fade,3,1);
      else {
      const grd = ctx.createLinearGradient(tx, ty, hx, hy);
      grd.addColorStop(0.00, 'rgba(150, 200, 255, 0)');
      grd.addColorStop(0.70, `rgba(185, 222, 255, ${(0.42 * fade).toFixed(3)})`);
      grd.addColorStop(1.00, `rgba(240, 250, 255, ${(0.85 * fade).toFixed(3)})`);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = grd;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(hx, hy);
      ctx.stroke();
      }

      const hd = 7;
      ctx.globalAlpha = 0.85 * fade;
      ctx.drawImage(sprites[1], hx - hd / 2, hy - hd / 2, hd, hd);
    }
  }

  // ---------- 风带（Dynamic 模式）：丝带状流光风痕，顺着音乐呼吸的柔光弧，右侧拖尾 ----------
  // 不用波浪线：每道风痕是一条大半径的轻弧，叶形收尖（尾细 → 中段最宽 → 头收尖发亮），像丝绸掠过
  const ribbons = [];
  function updateRibbons(dt, t) {
    if (bstorm > 0.10 && ribbons.length < 78 && Math.random() < dt * 19 * bstorm) {
      const span = Math.max(W, H);
      const thin = Math.random() < 0.5;               // 一半是细碎速度线
      ribbons.push({
        x: W * (0.05 + Math.random() * 1.08),         // 铺满全屏，离散度更高
        y: H * (0.02 + Math.random() * 0.96),
        len: span * (thin ? 0.10 + Math.random() * 0.14 : 0.20 + Math.random() * 0.26),
        sp: span * (thin ? 1.1 + Math.random() * 0.8 : 0.5 + Math.random() * 0.5),
        bend: 0,                                      // 直线风痕，不弯曲
        tilt: (Math.random() - 0.5) * 0.12,           // 基本水平，仅轻微上下斜
        wMax: thin ? 0.5 + Math.random() * 0.4 : 0.85 + Math.random() * 1.0,
        ice: Math.random() < 0.35,                    // 冰白 or 冰青
        life: 0,
        ttl: thin ? 0.7 + Math.random() * 0.7 : 1.7 + Math.random() * 1.5,
        ph: rand(TAU),
        front: Math.random() < 0.45,
      });
    }
    for (let i = ribbons.length - 1; i >= 0; i--) {
      const r = ribbons[i];
      r.life += dt;
      r.x += r.sp * (0.4 + 0.6 * Math.min(1.4, bstorm)) * (0.85 + 0.3 * windG + 0.45 * musicPulse) * dt;
      if (r.life > r.ttl || r.x - r.len > W + 100) ribbons.splice(i, 1);
    }
  }
  function drawRibbons(front, t) {
    const N = 16;
    for (const r of ribbons) {
      if (r.front !== front) continue;
      const k = r.life / r.ttl;
      const fade = Math.min(1, Math.pow(Math.sin(k * Math.PI), 1.4) * Math.min(1.2, bstorm) * clamp(0.78 + 0.35 * windG, 0.35, 1.2));
      if (fade <= 0.02) continue;
      // 随音乐的慢呼吸 + 踩拍提亮：明暗与宽度轻微起伏
      const breath = 0.74 + 0.10 * Math.sin(t * 1.15 + r.ph) + 0.62 * musicPulse;
      const bx = r.x, by = r.y;                               // 头（右）
      const ax = bx - r.len, ay = by + r.len * r.tilt;        // 尾（左）
      const dx = bx - ax, dy = by - ay;
      const L = Math.hypot(dx, dy) || 1;
      const nx = -dy / L, ny = dx / L;
      const qx = (ax + bx) / 2 + nx * r.bend;                 // 单弧控制点
      const qy = (ay + by) / 2 + ny * r.bend;
      if(gpu)gpu.segment(ax,ay,bx,by,r.wMax,r.ice?iceColor:airColor,fade,5,0,breath);
      else {
      const rgb = r.ice ? '216, 240, 255' : '150, 210, 255';
      const grd = ctx.createLinearGradient(ax, ay, bx, by);
      grd.addColorStop(0.00, `rgba(${rgb}, 0)`);
      grd.addColorStop(0.55, `rgba(${rgb}, ${(0.14 * fade * breath).toFixed(3)})`);
      grd.addColorStop(0.90, `rgba(${rgb}, ${(0.38 * fade * breath).toFixed(3)})`);
      grd.addColorStop(1.00, `rgba(244, 251, 255, ${(0.55 * fade).toFixed(3)})`);
      ctx.lineCap = 'round';

      // 外层柔晕：沿中心线一条很淡的宽光（风的"影子"层）
      ctx.strokeStyle = grd;
      ctx.globalAlpha = 0.10 * fade * breath;
      ctx.lineWidth = r.wMax * 4.6;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo(qx, qy, bx, by);
      ctx.stroke();

      // 亮芯：叶形丝带（尾细 → 中段宽 → 头收尖），沿弧线填渐变
      ctx.globalAlpha = 1;
      ctx.beginPath();
      const leftX = [], leftY = [], rightX = [], rightY = [];
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        const wu = r.wMax * Math.pow(Math.sin(Math.PI * u), 0.85) * (0.55 + 0.45 * u) * (0.8 + 0.2 * breath);
        const ix = 1 - u;
        const px = ix * ix * ax + 2 * ix * u * qx + u * u * bx;
        const py = ix * ix * ay + 2 * ix * u * qy + u * u * by;
        const tx = 2 * ix * (qx - ax) + 2 * u * (bx - qx);
        const ty = 2 * ix * (qy - ay) + 2 * u * (by - qy);
        const tl = Math.hypot(tx, ty) || 1;
        const ox = -ty / tl * wu * 0.5, oy = tx / tl * wu * 0.5;
        leftX.push(px + ox); leftY.push(py + oy);
        rightX.push(px - ox); rightY.push(py - oy);
      }
      ctx.moveTo(leftX[0], leftY[0]);
      for (let i = 1; i <= N; i++) ctx.lineTo(leftX[i], leftY[i]);
      for (let i = N; i >= 0; i--) ctx.lineTo(rightX[i], rightY[i]);
      ctx.closePath();
      ctx.fillStyle = grd;
      ctx.fill();
      }

      // 头部光点
      const hd = r.wMax * 5.2;
      ctx.globalAlpha = Math.min(1, 0.32 * fade * breath);
      ctx.drawImage(sprites[0], bx - hd / 2, by - hd / 2, hd, hd);
    }
  }

  // ---------- 风影（Dynamic 模式）：风洞尾流 ----------
  // 灰白风影从树右侧剪影吹出，像风洞里的烟：柔软烟团不断生长、扩散、消散，
  // 中间夹着细颗粒和沿流线弯曲的量子尘埃；不画硬线，不跟 BGM 节拍，只按自己的流速。
  const wakeHash = (x, y) => {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const wakeVnoise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = wakeHash(xi, yi), b = wakeHash(xi + 1, yi), c2 = wakeHash(xi, yi + 1), d2 = wakeHash(xi + 1, yi + 1);
    return a * (1 - u) * (1 - v) + b * u * (1 - v) + c2 * (1 - u) * v + d2 * u * v;
  };
  const wakeFbm = (x, y) => {
    let f = 0, amp = 0.55;
    for (let i = 0; i < 4; i++) {
      f += wakeVnoise(x, y) * amp;
      const nx = x * 2.03 + y * 0.37 + 11.7, ny = y * 2.01 + x * 0.23 + 5.3;
      x = nx; y = ny; amp *= 0.5;
    }
    return f;
  };

  // 带细颗粒的拉丝雾片：用来叠在烟团上补“量子尘埃”的细节
  const mistSprite = (() => {
    const w = 256, h = 96;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    const img = g.createImageData(w, h), d = img.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const nx = x / (w - 1) * 2 - 1;
        const ny = y / (h - 1) * 2 - 1;
        const ends = Math.pow(Math.max(0, 1 - nx * nx), 1.15);
        const warp = (wakeFbm(nx * 2.7 + 8.4, ny * 2.9 + 2.1) - 0.5) * 0.9;
        const half = 0.34 + 0.20 * ends;
        const ny2 = (ny + warp * 0.42) / half;
        const cloud = Math.exp(-ny2 * ny2 * 1.9) * ends;
        const fil = Math.pow(0.5 + 0.5 * Math.sin(ny * 9.5 + wakeFbm(nx * 3.6 + 4.1, ny * 2.2 + 7.6) * 8.0 + nx * 2.2), 2);
        const grain = wakeFbm(nx * 11 + 3.2, ny * 15 + 6.7);
        const speck = wakeHash(x * 1.37 + 5, y * 2.11 + 3);
        let a = cloud * (0.38 + 0.62 * fil) * (0.28 + 0.72 * grain) * (0.72 + 0.28 * speck);
        if (speck > 0.965) a *= 1.8;
        a = clamp(a * 1.35, 0, 1);
        const tone = 200 + Math.round(wakeFbm(nx * 2.1 + 2.2, ny * 3.3 + 1.4) * 26);
        const i = (y * w + x) * 4;
        d[i] = tone; d[i + 1] = tone + 5; d[i + 2] = tone + 14; d[i + 3] = Math.round(a * 255);
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  })();

  // 极软的烟团：边缘完整淡出到 0，内部带 fbm 起伏；拉伸旋转后就是虚化的尾流烟团
  const puffSprite = (() => {
    const w = 128, h = 128;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    const img = g.createImageData(w, h), d = img.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const nx = x / (w - 1) * 2 - 1;
        const ny = y / (h - 1) * 2 - 1;
        const r = Math.hypot(nx, ny);
        if (r >= 1) { d[(y * w + x) * 4 + 3] = 0; continue; }
        const n1 = wakeFbm(nx * 2.0 + 7.3, ny * 2.0 + 2.6);
        const n2 = wakeFbm(nx * 4.6 + 1.9, ny * 4.6 + 8.4);
        const rr = r * (0.80 + 0.32 * n1);
        const env = Math.exp(-rr * rr * 3.3) * Math.pow(Math.max(0, 1 - r), 0.75);
        const speck = wakeHash(x * 1.71 + 3.1, y * 2.33 + 7.7);
        let a = env * (0.50 + 0.58 * n2) * (0.86 + 0.24 * speck);
        if (speck > 0.975) a *= 1.7;
        a = clamp(a * 1.12, 0, 1);
        const tone = 204 + Math.round(wakeFbm(nx * 1.9 + 2.2, ny * 2.6 + 5.1) * 24);
        const i = (y * w + x) * 4;
        d[i] = tone; d[i + 1] = tone + 5; d[i + 2] = tone + 13; d[i + 3] = Math.round(a * 255);
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  })();

  // 流动的烟团：从右侧剪影不断吹出，向右扩散、变大、消散
  const wakePuffs = [];
  const WAKE_PUFF_MAX = 160;
  let wakeEmit = 0;
  function spawnWakePuff(cx, cy, S, speedK, sizeK) {
    const dy = (Math.random() * 2 - 1) * 0.90;
    const rf = Math.pow(clamp((dy + 1) * 0.5, 0.02, 1), 0.94);
    const xStart = cx + 0.78 * S * rf * (0.40 + Math.random() * 0.50);
    const yStart = cy + dy * S + (Math.random() - 0.5) * S * 0.10;
    const size0 = (6.5 + Math.random() * 10) * sizeK * (0.8 + 0.4 * Math.random());
    const curl = Math.random() < 0.24;               // 四分之一烟团会卷成尾涡，细节更活
    wakePuffs.push({
      x: xStart, y: yStart, dy,
      vx: (curl ? 150 + Math.random() * 170 : 280 + Math.random() * 250) * speedK,
      vy: dy * (26 + Math.random() * 40) * speedK + (Math.random() - 0.5) * 16 * speedK,
      age: 0, life: 1.15 + Math.random() * 1.15,
      s0: size0, s1: size0 * (3.2 + Math.random() * 2.4),
      stretch: 1.30 + Math.random() * 1.25,
      rot: (Math.random() - 0.5) * 0.45 + Math.atan2(dy * 0.16, 1),
      spin: curl ? (Math.random() < 0.5 ? -1 : 1) * (0.24 + Math.random() * 0.30) : (Math.random() - 0.5) * 0.24,
      swirlA: (curl ? 24 + Math.random() * 28 : 6 + Math.random() * 18) * speedK,
      swirlF: curl ? 2.2 + Math.random() * 2.4 : 1.5 + Math.random() * 2.4,
      swirlP: rand(TAU),
      alpha: 0.070 + Math.random() * 0.070,
      grain: Math.random() < 0.70,
      warm: Math.random() < 0.14,
      seed: Math.random(),
    });
  }

  // 沿尾流弯曲飞散的量子尘埃：只画粒子，不画连线
  const wakeGrains = Array.from({ length: 190 }, () => ({
    dy: (Math.random() * 2 - 1) * 0.90,
    phase: Math.random(),
    spd: 0.36 + Math.random() * 0.50,
    r: 0.55 + Math.pow(Math.random(), 1.6) * 1.85,
    a: 0.17 + Math.random() * 0.40,
    tw: 0.6 + Math.random() * 1.8,
    ph: rand(TAU),
    fanK: 0.55 + Math.random() * 0.80,
    warm: Math.random() < 0.15,
    waveK: 4.6 + Math.random() * 4.5,
    waveA: 0.7 + Math.random() * 0.9,
  }));

  // 柔软烟流骨架：16 条上下错落、弯曲的流线，每条由一串虚化烟团叠出来（没有硬线）
  const wakeLanes = Array.from({ length: 19 }, (_, i) => {
    const r = (i + 0.5) / 19;
    return {
      dy: -0.92 + 1.84 * r + (Math.random() - 0.5) * 0.06,
      flow: 0.54 + Math.random() * 0.30,
      phase: Math.random(),
      off: Math.random(),
      fanK: 0.50 + Math.random() * 0.55,
      waveA: 0.032 + Math.random() * 0.042,
      waveK: 4.8 + Math.random() * 4.6,
      waveP: rand(TAU),
      wave2A: 0.012 + Math.random() * 0.024,
      wave2K: 9.0 + Math.random() * 7.0,
      wave2P: rand(TAU),
      curl: Math.random() < 0.28,
      curlA: 0.045 + Math.random() * 0.060,
      curlK: 1.25 + Math.random() * 1.25,
      curlP: rand(TAU),
      width: 0.55 + Math.random() * 0.75,
      alpha: 0.58 + Math.random() * 0.42,
      stretch: 1.35 + Math.random() * 1.05,
      grain: Math.random() < 0.6,
      seed: Math.random(),
    };
  });

  // 贴着烟流飞的细颗粒：让每条烟流有可见的“量子尘埃”轨迹，但只画粒子不画线
  const wakeLaneGrains = wakeLanes.map(() => Array.from({ length: 20 }, () => ({
    phase: Math.random(),
    spd: 0.55 + Math.random() * 0.75,
    off: (Math.random() * 2 - 1) * 0.050,
    r: 0.50 + Math.pow(Math.random(), 1.7) * 1.75,
    a: 0.13 + Math.random() * 0.34,
    tw: 0.6 + Math.random() * 1.7,
    ph: rand(TAU),
    warm: Math.random() < 0.16,
  })));

  function drawWindWake(t, dt) {
    if (storm <= 0.02) { wakePuffs.length = 0; return; }
    const wPow = Math.min(1.65, bstorm);
    const portrait = H > W * 1.12;
    const S=Math.min(H*(portrait&&W<800?.255:.309),W*(portrait?.43:.40));
    const cx = W * 0.5;
    const cy=H*(portrait?(W<800?.554:.58):.513);
    const speedK = Math.max(0.72, W / 1280) * (0.78 + 0.38 * wPow);
    const sizeK = Math.max(0.62, Math.min(1.25, S / 260));

    // 0) 柔软的烟流骨架：每条流线用 13 个大小渐变的虚化烟团叠出来，歪斜、分叉、带卷
    for (let li = 0; li < wakeLanes.length; li++) {
      const L = wakeLanes[li];
      const rf = Math.pow(clamp((L.dy + 1) * 0.5, 0.02, 1), 0.94);
      const x0 = cx + 0.78 * S * rf * (0.18 + 0.35 * L.off);
      const x1 = W + W * 0.18;
      const dx = x1 - x0;
      const baseY = cy + L.dy * S * 0.92;
      const yAt = (u) => {
        let y = baseY + L.dy * S * 0.30 * L.fanK * Math.pow(u, 1.22);
        y += S * L.waveA * Math.sin(u * L.waveK - t * 1.7 + L.waveP) * Math.pow(u, 1.05);
        y += S * L.wave2A * Math.sin(u * L.wave2K - t * 2.5 + L.wave2P) * Math.pow(u, 1.3);
        if (L.curl) y += S * L.curlA * Math.sin(u * L.curlK * 6.283 - t * 2.0 + L.curlP) * Math.pow(u, 1.35);
        return y;
      };
      const M = 15;
      const flowU = t * L.flow + L.phase;
      const baseSize = (9.5 + 6.5 * L.width) * sizeK;
      for (let k = 0; k < M; k++) {
        const u = (flowU + k / M) % 1;
        if (u < 0.012) continue;
        const env = Math.pow(Math.max(0, Math.sin(Math.PI * clamp((u - 0.01) / 0.98, 0, 1))), 0.9);
        if (env < 0.03) continue;
        const x = x0 + dx * u;
        const y = yAt(u) + S * 0.026 * Math.sin(k * 2.13 + L.waveP * 1.7 + L.seed * 8.0);
        const sz = baseSize * (0.62 + 2.0 * Math.pow(u, 1.05)) * (0.86 + 0.26 * Math.sin(k * 1.9 + L.seed * 9.0));
        const alpha = Math.min(0.28, wPow * L.alpha * env * 0.205);
        if (alpha < 0.006) continue;
        const ang = Math.atan2(yAt(Math.min(1, u + 0.02)) - yAt(Math.max(0, u - 0.02)), dx * 0.04)
          + 0.10 * Math.sin(t * L.flow * 2.2 + k * 1.3 + L.waveP);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(ang);
        ctx.globalAlpha = alpha;
        ctx.drawImage(puffSprite, -sz * L.stretch * 0.5, -sz * 0.5, sz * L.stretch, sz);
        if (L.grain && ((k + (L.seed * 7 | 0)) & 1) === 0) {
          ctx.globalAlpha = Math.min(0.13, alpha * 0.56);
          ctx.drawImage(mistSprite, -sz * L.stretch * 0.56, -sz * 0.35, sz * L.stretch * 1.12, sz * 0.70);
        }
        ctx.restore();
      }
      // 流线上的量子尘埃：大小和亮度不一，顺着烟流的弯曲方向流动
      for (const g of wakeLaneGrains[li]) {
        const u = (g.phase + t * L.flow * g.spd) % 1;
        if (u < 0.012 || u > 0.988) continue;
        const eg = Math.pow(Math.max(0, Math.sin(Math.PI * clamp((u - 0.01) / 0.98, 0, 1))), 0.75);
        const x = x0 + dx * u + S * 0.022 * Math.sin(g.ph + u * 13.0 - t * 1.8);
        const y = yAt(u) + g.off * S + S * 0.022 * Math.sin(u * 15.0 - t * 2.2 + g.ph);
        const a = Math.min(0.55, g.a * eg * wPow * (0.58 + 0.42 * Math.sin(t * g.tw + g.ph)));
        if (a < 0.015) continue;
        ctx.globalAlpha = a;
        ctx.fillStyle = g.warm ? 'rgb(231, 226, 216)' : 'rgb(205, 217, 232)';
        const rr = g.r * (0.82 + 0.18 * Math.sin(t * 1.5 + g.ph * 2));
        ctx.fillRect(x - rr * 0.5, y - rr * 0.5, rr, rr);
      }
      ctx.globalAlpha = 1;
    }
    ctx.globalAlpha = 1;

    // 1) 烟团：风洞尾流的体积与“虚化”主要靠它们
    wakeEmit += dt * 40 * (0.55 + 0.70 * wPow);
    while (wakeEmit >= 1) {
      wakeEmit -= 1;
      if (wakePuffs.length < WAKE_PUFF_MAX) spawnWakePuff(cx, cy, S, speedK, sizeK);
    }
    for (let i = wakePuffs.length - 1; i >= 0; i--) {
      const p = wakePuffs[i];
      p.age += dt;
      if (p.age >= p.life || p.x > W + W * 0.26) { wakePuffs.splice(i, 1); continue; }
      const k = p.age / p.life;
      p.x += p.vx * dt;
      p.vy += p.dy * 9 * speedK * dt;
      p.y += p.vy * dt + Math.sin(p.age * p.swirlF + p.swirlP) * p.swirlA * dt;
      p.rot += p.spin * dt;
      const env = Math.pow(Math.sin(Math.PI * Math.min(1, k)), 1.15);
      const alpha = Math.min(0.28, p.alpha * env * wPow);
      if (alpha < 0.005) continue;
      const sz = p.s0 + (p.s1 - p.s0) * Math.pow(k, 0.62);
      const wob = 0.10 * Math.sin(p.age * p.swirlF * 0.7 + p.swirlP);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot + wob);
      ctx.scale(p.stretch, 1.0);
      // 外层更虚的微光，让烟团边缘化开得更自然
      ctx.globalAlpha = alpha * 0.36;
      ctx.drawImage(puffSprite, -sz * 0.78, -sz * 0.78, sz * 1.56, sz * 1.56);
      ctx.globalAlpha = alpha;
      ctx.drawImage(puffSprite, -sz * 0.5, -sz * 0.5, sz, sz);
      if (p.grain) {
        // 细颗粒雾片叠在烟团内部，给虚化里补上流动的颗粒细节
        ctx.globalAlpha = Math.min(0.18, alpha * 0.72);
        ctx.drawImage(mistSprite, -sz * 0.60, -sz * 0.38, sz * 1.20, sz * 0.76);
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // 2) 量子尘埃：从右侧剪影附近被吹出，沿弯曲流线向右扩散
    for (const g of wakeGrains) {
      const u = (g.phase + t * g.spd) % 1;
      const envU = Math.pow(Math.max(0, Math.sin(Math.PI * clamp((u - 0.02) / 0.96, 0, 1))), 0.8);
      if (envU < 0.02) continue;
      const rf = Math.pow(clamp((g.dy + 1) * 0.5, 0.02, 1), 0.94);
      const x0 = cx + 0.78 * S * rf * 0.36;
      const x1 = W + W * 0.24;
      const x = x0 + (x1 - x0) * u;
      const fan = g.dy * S * 0.30 * g.fanK * Math.pow(u, 1.25);
      const wave = S * 0.050 * g.waveA * Math.sin(u * g.waveK * 2.6 - t * 1.7 + g.ph) * Math.pow(u, 1.05);
      const y = cy + g.dy * S * 0.92 + fan + wave;
      const pack = 0.62 + 0.38 * Math.sin(u * 22 - t * 2.6 + g.ph);
      const alpha = Math.min(0.50, g.a * envU * pack * (0.55 + 0.45 * Math.sin(t * g.tw + g.ph)) * wPow);
      if (alpha < 0.012) continue;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = g.warm ? 'rgb(231, 226, 216)' : 'rgb(203, 215, 231)';
      const rr = g.r * (0.85 + 0.15 * Math.sin(t * 1.35 + g.ph * 2));
      ctx.fillRect(x - rr * 0.5, y - rr * 0.5, rr, rr);
    }
    ctx.globalAlpha = 1;
  }

  // ---------- 视差：鼠标移动 / 双指平移时星空与标题轻微错位，营造纵深 ----------
  // touch：本次视差由触屏双指驱动（松手后自动回正）；hold：双指正按在屏上
  const par = { x: 0, y: 0, tx: 0, ty: 0, touch: false, hold: false };
  const posterEl = document.querySelector('.poster');
  window.addEventListener('pointermove', (e) => {
    if (!W || !H) return;
    if (e.pointerType === 'touch') return;
    par.touch = false;
    par.tx = (e.clientX / W - 0.5) * 2;
    par.ty = (e.clientY / H - 0.5) * 2;
  }, { passive: true });

  // ---------- 圣诞树：分层圆锥上的离散粒子 ----------
  const TREE_H = 2.0;
  const TREE_R = 0.78;
  const STAR_Y = TREE_H / 2 + 0.16;
  let tree = [];
  let treeOrnaments = [], treeGarland = [];
  // 彩球配色：[高光, 主色, 暗部]
  const ORN_PALETTES = [
    { hi: [255, 248, 222], mid: [255, 196, 96], lo: [120, 66, 14] },   // 金
    { hi: [255, 238, 242], mid: [255, 126, 170], lo: [100, 20, 54] },  // 玫瑰
    { hi: [238, 255, 255], mid: [120, 232, 255], lo: [18, 90, 114] },  // 冰青
    { hi: [246, 238, 255], mid: [180, 148, 255], lo: [56, 32, 112] },  // 紫晶
    { hi: [255, 255, 246], mid: [240, 226, 190], lo: [108, 96, 66] },  // 珠白
    { hi: [255, 238, 226], mid: [255, 118, 96], lo: [108, 22, 14] },   // 红玉
  ];

  // 光照：主光来自左上前方（相机空间固定），树旋转时亮面/暗面随之变化；
  // 顶部星星作为点光源向下打光，越靠近树顶越亮
  const LIGHT = { x: -0.48, y: 0.60, z: 0.64 };
  // 暴风雪侧逆光：来自右侧的冷白风之光，只在 Dynamic 模式生效
  const LIGHT_RIM = { x: 0.78, y: 0.20, z: 0.58 };
  // 银河带的走向（与背景银河一致），粒子散开时汇入这条带
  const BAND = (() => {
    const a = -0.36;
    const ax = Math.cos(a), ay = Math.sin(a);
    return { ax, ay, bx: -ay, by: ax };
  })();
  const N_K = 0.55;
  function radialNormal(a) {
    const m = Math.hypot(1, N_K);
    return { nx: Math.cos(a) / m, ny: N_K / m, nz: Math.sin(a) / m };
  }
  function starLit(y) {
    return Math.exp(-Math.abs(y - STAR_Y) / 0.42);
  }

  function buildTree() {
    tree=[];boughData=[];fibreSeed=3476152;
    treeOrnaments = [];
    treeGarland = [];
    const tiers = 16;

    // 每层由若干根"树枝"组成：从内侧斜向外下方伸展、枝梢略微下垂，
    // 枝与枝之间留空、相邻层互相搭接，轮廓有自然的参差感
    for (let k = 0; k < tiers; k++) {
      const f = k / (tiers - 1);                          // 0 = 底层, 1 = 顶层
      const rBase = TREE_R * Math.pow(1 - f, 0.94) * (0.95 + 0.10 * Math.random());
      if (rBase < 0.03) continue;
      const yBase = -TREE_H / 2 + f * TREE_H * 1.022;
      const boughs = 6 + Math.round(4.5 * (1 - f));
      const angOff = Math.random() * TAU;
      for (let b = 0; b < boughs; b++) {
        const a0 = angOff + ((b + (Math.random() - 0.5) * 0.35) / boughs) * TAU;
        const lenJ = 0.86 + Math.random() * 0.24;         // 每根枝长短不一 → 参差轮廓
        const droop = 0.035 + Math.random() * 0.045;      // 枝梢下垂量
        const rise = 0.075 + Math.random() * 0.045;       // 枝根高于层底
        const spread = (TAU / boughs) * (0.30 + Math.random() * 0.22);
        branch(a0,rBase*lenJ,yBase,rise,droop);
        const count = Math.round(8 + 28 * rBase * lenJ);
        for (let i = 0; i < count; i++) {
          const u = Math.pow(Math.random(), 0.72);        // 越靠枝梢越密
          const a = a0 + (Math.random() - 0.5) * spread * (0.35 + 0.65 * u);
          const r = rBase * lenJ * (0.10 + 0.90 * u);
          const y = yBase + rise * Math.pow(1 - u, 1.4) - droop * u * u
                  + (Math.random() - 0.5) * 0.03 * (0.3 + u);
          const bright = Math.random() < 0.055;
          const n = radialNormal(a);
          tree.push({
            x: Math.cos(a) * r,
            y,
            z: Math.sin(a) * r,
            nx: n.nx, ny: n.ny, nz: n.nz,
            lit: starLit(y),
            spark: bright,
            ci: 3.6 + (1 - f) * 5.2 + (Math.random() - 0.5) * 1.8,   // 上冰青 → 下深蓝紫
            acc: bright ? 10 + Math.floor(Math.random() * 3) : -1, // 点缀亮点用高饱和冷色
            s: bright ? 0.0088 + Math.random() * 0.003 : 0.0046 + Math.random() * 0.003,
            a: bright ? 0.95 : 0.60 + Math.random() * 0.40,
            ph: rand(TAU),
            tw: 0.25 + Math.random() * 1.2,
          });
        }
        // 细针叶：更小更密的粒子，补出树冠的细腻针叶纹理与层次
        const needles = Math.round(4 + 11 * rBase * lenJ);
        for (let i = 0; i < needles; i++) {
          const u = Math.pow(Math.random(), 0.68);
          const a = a0 + (Math.random() - 0.5) * spread * (0.55 + 0.65 * u);
          const r = rBase * lenJ * (0.08 + 0.95 * u) * (0.82 + Math.random() * 0.24);
          const y = yBase + rise * Math.pow(1 - u, 1.4) - droop * u * u
                  + (Math.random() - 0.5) * 0.045 * (0.35 + u);
          const n = radialNormal(a);
          tree.push({
            x: Math.cos(a) * r, y, z: Math.sin(a) * r,
            nx: n.nx, ny: n.ny, nz: n.nz,
            lit: starLit(y), spark: false,
            ci: 2.8 + (1 - f) * 5.6 + (Math.random() - 0.5) * 2.0,
            acc: -1,
            s: 0.0026 + Math.random() * 0.0023,
            a: 0.30 + Math.random() * 0.40,
            ph: rand(TAU), tw: 0.35 + Math.random() * 1.35,
          });
        }
        // 枝梢雪晶：每根枝尖的几颗冰亮小点，让树的外轮廓更利落
        const tips = 2 + ((Math.random() * 2) | 0);
        for (let i = 0; i < tips; i++) {
          const a = a0 + (Math.random() - 0.5) * spread * 0.5;
          const r = rBase * lenJ * (0.92 + Math.random() * 0.12);
          const y = yBase - droop * 1.02 + rise * 0.02 + (Math.random() - 0.5) * 0.018;
          const n = radialNormal(a);
          const bright = Math.random() < 0.4;
          tree.push({
            x: Math.cos(a) * r, y, z: Math.sin(a) * r,
            nx: n.nx, ny: n.ny, nz: n.nz,
            lit: starLit(y), spark: bright,
            ci: 0.7 + Math.random() * 2.4,
            acc: bright && Math.random() < 0.5 ? 10 + ((Math.random() * 2) | 0) : -1,
            s: 0.0052 + Math.random() * 0.0028,
            a: 0.72 + Math.random() * 0.28,
            ph: rand(TAU), tw: 0.45 + Math.random() * 1.5,
          });
        }
      }
    }

    // 树干（稀疏粒子圆柱）
    for (let i = 0; i < 90; i++) {
      const a = ((i + Math.random()) / 90) * TAU;
      const r = Math.sqrt(Math.random()) * 0.055;
      tree.push({
        x: Math.cos(a) * r,
        y: -TREE_H / 2 - rand(0.02, 0.2),
        z: Math.sin(a) * r,
        nx: Math.cos(a) * 0.9, ny: 0.12, nz: Math.sin(a) * 0.9,
        lit: 0,
        ci: 8.2 + (Math.random() - 0.5) * 1.6,
        acc: -1,
        s: 0.003 + Math.random() * 0.0028,
        a: 0.22 + Math.random() * 0.3,
        ph: rand(TAU),
        tw: 0.2 + Math.random() * 0.5,
      });
    }

    // 顶部星星：中心光团 + 三轴六向的星芒
    for (let i = 0; i < 44; i++) {
      tree.push({
        x: gauss() * 0.024, y: STAR_Y + gauss() * 0.024, z: gauss() * 0.024,
        nx: 0, ny: 1, nz: 0, lit: 1, spark: true,
        ci: 0.3 + Math.random() * 1.2,
        acc: -1,
        s: 0.004 + Math.random() * 0.0035,
        a: 0.8 + Math.random() * 0.2,
        ph: rand(TAU), tw: 0.5 + Math.random() * 1.5,
      });
    }
    const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    const rayLen = 0.30;
    for (const d of dirs) {
      const n = 24;
      for (let i = 1; i <= n; i++) {
        const t = i / n;
        const spread = 0.008 * (0.3 + t);
        tree.push({
          x: d[0] * rayLen * t + gauss() * spread,
          y: STAR_Y + d[1] * rayLen * t + gauss() * spread,
          z: d[2] * rayLen * t + gauss() * spread,
          nx: 0, ny: 0.85, nz: 0.5, lit: 1, spark: true,
          ci: 1.0 + t * 3.0,           // 星芒：根部冰白青 → 芒尖偏蓝
          acc: -1,
          s: 0.0072 * (1 - t) + 0.0026,
          a: 0.28 + (1 - t) * 0.72,
          ph: rand(TAU), tw: 0.6 + Math.random() * 1.6,
        });
      }
    }

    // 树饰：高清彩球（有高光与玻璃质感）+ 两股螺旋灯串（小珍珠灯）；散开时先淡出，不参与光束
    const ornUsed = new Set();
    let ornMade = 0, ornTries = 0;
    while (ornMade < 34 && ornTries < 500) {
      ornTries++;
      const pi = (Math.random() * tree.length) | 0;
      if (ornUsed.has(pi)) continue;
      const p = tree[pi];
      // 彩球挂在树枝粒子附近：避免悬浮在树冠外，位置跟着枝形走
      if (!p || p.spark || p.y < -TREE_H / 2 + 0.12 || p.y > TREE_H / 2 - 0.24) continue;
      ornUsed.add(pi);
      const rr = Math.hypot(p.x, p.z);
      if (rr < 0.06) continue;                     // 避开树干中心
      treeOrnaments.push({
        x: p.x * 1.015, y: p.y + 0.012, z: p.z * 1.015,
        size: 0.0155 + Math.random() * 0.0105,
        pal: ornMade % ORN_PALETTES.length,
        ph: rand(TAU), tw: 0.5 + Math.random() * 1.2,
      });
      ornMade++;
    }
    const GARLAND_COLS = ['#fff4d6', '#e9fbff', '#ffd9e6', '#d9f4ff', '#ffe7b0'];
    const garlandDefs = [{ a0: 0.35, turns: 3.5, dir: 1 }, { a0: 2.6, turns: 3.1, dir: -1 }];
    for (const gd of garlandDefs) {
      const gn = 64;
      for (let i = 0; i < gn; i++) {
        const fy = 0.05 + (i / (gn - 1)) * 0.85;
        const y = -TREE_H / 2 + fy * TREE_H * 0.93;
        const coneR = TREE_R * Math.pow(1 - fy, 0.94);
        const a = gd.a0 + gd.dir * gd.turns * TAU * fy;
        const r = coneR * 1.03 + 0.006;
        treeGarland.push({
          x: Math.cos(a) * r, y, z: Math.sin(a) * r,
          size: 0.0040 + Math.random() * 0.0018,
          col: GARLAND_COLS[i % GARLAND_COLS.length],
          pal: (i % 2 === 0) ? 0 : 1,
          ph: rand(TAU), tw: 0.6 + Math.random() * 1.6,
        });
      }
    }

    // 每颗粒子的"银河归宿"：散开后沿银河带漂移、闪烁，融入背景星尘
    for (const p of tree) {
      const onBand = Math.random() < 0.82;
      p.sAl = (Math.random() * 2 - 1) * 0.85;                       // 带上位置（单位：屏宽）
      p.sPerp = onBand ? gauss() * (0.04 + Math.random() * 0.07) : (Math.random() * 2 - 1) * 0.85;
      p.sSpd = (onBand ? 0.007 : 0.004) + Math.random() * 0.014;    // 沿带漂移速度
      p.sCurl = 0.006 + Math.random() * 0.018;                      // 垂直带的游动幅度
      p.sCf = 0.3 + Math.random() * 0.55;
      p.sWf = 0.25 + Math.random() * 0.65;
      p.sPh = rand(TAU);
      p.sWob = 3 + Math.random() * 8;
      p.sTw = 0.4 + Math.random() * 1.6;
      p.sR = 0.55 + Math.random() * 1.5 + (Math.random() < 0.07 ? 1.3 : 0);
      p.sA = 0.22 + Math.random() * 0.5 + (onBand ? 0.12 : 0);
      p.sCi = Math.random() < 0.12 ? 1 : 3 + Math.floor(Math.random() * 7);
      p.slice=clamp(.5+.5*p.y,0,1);
      p.localR=Math.max(.055,.78*Math.pow(1-p.slice,.94));
      p.reach=clamp(Math.hypot(p.x,p.z)/p.localR,0,1.1);
      p.sDelay=Math.pow(Math.random(),1.4)*.26;                // 错峰消散
      p.hue=clamp(Math.floor(((Math.atan2(p.z, p.x) + Math.PI) / TAU) * 12), 0, 11);  // 光束按树上的方位取虹彩色
      // 点亮分散在各层的少量引导粒子。相位随枝条固定，不逐帧随机抽样。
      p.beam=p.y<1.01&&p.ph<.70&&p.reach>.43;
      p.begin=.17+.55*(p.tw%1);
      p.hue=p.hue<2?1:p.hue>9?10:p.hue;
      p.sSx = (Math.random() - 0.5) * 160;                          // 飘散路径的弯曲控制点
      p.sSy = (Math.random() - 0.5) * 160;
    }
  }

  // ---------- 尺寸与静态背景缓存 ----------

  const backdrop = document.createElement('canvas');

  // 星鲸布局参数：背景鲸形与体内符号共用同一套坐标
  function whaleFrame(){
    const portrait=H>W*1.12;
    return {portrait,scale:portrait?0.94:0.86,theta:portrait?-0.16:-0.12,wcxN:0,wcyN:(H*(portrait?0.550:0.540)-H*0.5)/W};
  }
  // 底色 + 星云 + 银河带光晕是静止的，一次性画进离屏画布，每帧只贴一张图
  function deposit(g){
      // 星空鲸：用初始版星空的银河质感（蓝紫星云、暗尘带、密星、亮星与 #98c9ff 星点），
      // 把整条银河的密度自然堆成鲸的外形；不描边、不加亮边——鲸的轮廓只由星云和密星的分布形成，
      // 鲸外仍是同一片星空。鲸腹正对圣诞树后方，树挡在鲸腹前面。
      const b=document.createElement('canvas'),w=b.width=Math.min(1550,Math.round(W*DPR)),h=b.height=Math.round(w*H/W);
      const c=b.getContext('2d'),pic=c.createImageData(w,h),out=pic.data;
      let seed=12766;
      function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
      const m=Float32Array.from({length:65536},()=>rnd()-.5);
      function nv(x,y){
        const X=Math.floor(x),Y=Math.floor(y),k=(X+Y*251)&65535;
        let f=x-X,v=y-Y; f=f*f*(3-2*f);v=v*v*(3-2*v);
        return (m[k]*(1-f)+m[(k+1)&65535]*f)*(1-v)+(m[(k+251)&65535]*(1-f)+m[(k+252)&65535]*f)*v
      }
      function fb(x,y){
        let f=0,amp=.64;
        for(let i=0;i<7;i++){f+=nv(x,y)*amp;let tmp=1.67*x-1.21*y+87;y=1.21*x+1.67*y+5;x=tmp;amp*=.62}
        return f
      }
      const c01=(v)=>v<0?0:v>1?1:v;
      const sm=(a,b,x)=>{const k=c01((x-a)/(b-a));return k*k*(3-2*k)};

      // ---------- 鲸形浓度蒙版：局部坐标 s 沿头→尾，t 向下；SDF 软并集只当“星河密度场” ----------
      const wf=whaleFrame(), portrait=wf.portrait, wScale=wf.scale, wTheta=wf.theta;
      const wc = Math.cos(wTheta), ws = Math.sin(wTheta);
      const wcxN = wf.wcxN, wcyN = wf.wcyN;
      // [es, et, rx, ry, cos, sin, k]：身体 / 头 / 尾柄 / 尾鳍上叶 / 尾鳍下叶 / 胸鳍 / 背鳍
      const wPrims = [
        [-0.060, 0.015, 0.345, 0.120, Math.cos(-0.02), Math.sin(-0.02), 0.05],
        [-0.340, 0.020, 0.150, 0.105, Math.cos(0.06), Math.sin(0.06), 0.05],
        [ 0.250,-0.020, 0.180, 0.048, Math.cos(-0.06), Math.sin(-0.06), 0.04],
        [ 0.445,-0.075, 0.115, 0.048, Math.cos(-0.58), Math.sin(-0.58), 0.035],
        [ 0.445, 0.030, 0.115, 0.048, Math.cos(0.52), Math.sin(0.52), 0.035],
        [ 0.080,-0.120, 0.036, 0.022, Math.cos(-0.62), Math.sin(-0.62), 0.035],
      ];
      function whaleD(s,t){
        let d=0;
        for(let i=0;i<wPrims.length;i++){
          const p=wPrims[i];
          const u=(s-p[0])*p[4]+(t-p[1])*p[5];
          const v=-(s-p[0])*p[5]+(t-p[1])*p[4];
          const kk=Math.sqrt((u*u)/(p[2]*p[2])+(v*v)/(p[3]*p[3]));
          const dd=(kk-1)*Math.min(p[2],p[3]);
          if(i===0){d=dd;continue}
          const k=p[6], hh=Math.max(0,Math.min(1,.5+.5*(dd-d)/k));
          d=dd*(1-hh)+d*hh-k*hh*(1-hh);
        }
        return d;
      }
      function whaleAt(px,py){
        const dx=(px - W*0.5)/W - wcxN, dy=(py - H*0.5)/W - wcyN;
        const s=(dx*wc+dy*ws)/wScale, t=(-dx*ws+dy*wc)/wScale;
        return [s,t,whaleD(s,t)];
      }

      // 1) 像素层：完全沿用初始版星空的银河渲染（蓝紫星云、暗尘带、配色原样），不往背景里塞鲸形云——
      // 鲸不是一块被抠出来的星云，而是接下来由“星点/粒子”的密集堆积在银河中量化出来。
      for(let j=0,n=0;j<h;j++)for(let i=0;i<w;i++,n+=4){
      let x=(i-.5*w)/w,y=(j-.5*h)/w,a=(.936*x-.352*y),r=(.352*x+.936*y);
      let fil=fb(a*6+10,r*13+57),warp=fb(a*10.5+fil*.83+4,r*21+fil*1.2);
      let lane=r-.03*fil+.008*Math.sin(a*23),fall=Math.exp(-Math.abs(lane*10.5)-a*a*3.9);
      let d=lane+warp*.052+.011*Math.sin(12*a);
      let nd=fb(a*20-17*fil,r*47+warp*2+17);
      let dust=.42+.87*clamp(.45+nd*.88+warp,0,1);
      let f=fall*dust*(.72+fil*.9+warp*1.13)*(.22+1.65*Math.exp(-Math.abs(d+.01)*20))*(1-.79*Math.exp(-Math.abs(d)*130));
      let tint=.5+.47*Math.sin(10*a-12*r+1.9*fil+3.4*warp);
      let cirrus=Math.max(0,.64-fil*1.22+nd*.86)*Math.exp(-Math.abs(r+.046+fil*.09)*16-a*a*3);
      let q=rnd()*1.5;
      out[n]=f*(77-53*tint)+cirrus*28+q;out[n+1]=f*(63+52*tint)+cirrus*14+q;out[n+2]=f*(146+12*tint)+cirrus*47+q;out[n+3]=255
      }

      c.putImageData(pic,0,0);g.globalCompositeOperation='lighter';g.globalAlpha=.91;g.drawImage(b,0,0,W,H);

      const u=Math.min(W,H*1.5)/1440;
      // 2) 初始版银河的 17500 颗星带密星：原样保留
      for(let i=0;i<17500;i++){
        const a=rnd()*1.4-.7,v=(rnd()+rnd()+rnd()-1.5)*(.045+.13*rnd())+.009*Math.sin(a*18);
        const x=W*(.5+.936*a+.352*v),y=H*.5+W*(-.352*a+.936*v);
        const d=(.38+Math.pow(rnd(),5)*1.26)*u;
        g.globalAlpha=(.08+rnd()*.48)*(.54+.46*Math.exp(-a*a*5));
        g.fillStyle=i%7?'#98c9ff':'#ffe0bd';g.fillRect(x,y,d,d)
      }

      // 3) 粒子量化出的鲸：星点本身在银河里堆成鲸形——没有描边、没有鲸形星云块，
      // 轮廓只由星点密度和亮度自然形成；头、尾、鳍的密度稍高，细节保持含蓄。
      // 3a) 细星点：铺满鲸身，形成鲸形星河的“体”
      let made=0,tries=0;
      while(made<24500&&tries<250000){
        tries++;
        const px=rnd()*W,py=rnd()*H;
        const q=whaleAt(px,py),s=q[0],t=q[1],d=q[2];
        if(d>0.10)continue;
        const feather=c01((0.10-d)/0.20);
        const spineW=Math.exp(-Math.pow((t-.005)/.085,2));
        const tailW=c01((s-.22)/.22);
        const headW=Math.exp(-Math.pow((s+.32)/.18,2));
        const edgeW=Math.exp(-Math.pow((d+0.020)/0.060,2));
        const wgt=(.36+.48*edgeW+.24*spineW+.44*tailW+.30*headW)*(.20+.80*feather);
        if(rnd()>Math.min(1,wgt))continue;
        const dd=(.38+Math.pow(rnd(),5)*1.35)*u;
        g.globalAlpha=Math.min(1,(.08+rnd()*.44)*(.55+.45*Math.exp(-Math.pow((s+.1)/.42,2))));
        g.fillStyle=made%7?'#98c9ff':(made%13?'#e4f5ff':'#ffe0bd');
        g.fillRect(px,py,dd,dd);
        made++;
      }
      // 3b) 中等粒子：让鲸的脊线、尾叶、胸鳍和头部有更清楚的“粒子簇”重量
      let mid=0,mtries=0;
      while(mid<3500&&mtries<78000){
        mtries++;
        const px=rnd()*W,py=rnd()*H;
        const q=whaleAt(px,py),s=q[0],t=q[1],d=q[2];
        if(d>0.085)continue;
        const feather=c01((0.085-d)/0.16);
        const spineW=Math.exp(-Math.pow((t-.005)/.075,2));
        const tailW=sm(.26,.44,s);
        const headW=Math.exp(-Math.pow((s+.32)/.16,2));
        const edgeW=Math.exp(-Math.pow((d+0.018)/0.055,2));
        const boost=Math.max(spineW*.64,tailW*.90,headW*.70,edgeW*.38);
        if(rnd()>Math.min(1,(.09+.72*boost)*(.25+.75*feather)))continue;
        const dd=(1.0+Math.pow(rnd(),2)*1.7)*u;
        g.globalAlpha=.32+rnd()*.42;
        g.fillStyle=mid%7?'#c9ecff':'#e8fbff';
        g.beginPath();g.arc(px,py,dd*.55,0,Math.PI*2);g.fill();
        mid++;
      }
      // 3c) 粒子簇的亮核：少量带柔光的星点，集中在背脊/尾叶/胸鳍/头部，像量子点一样一颗颗亮着
      let qstar=0,qtries=0;
      while(qstar<190&&qtries<4200){
        qtries++;
        const px=rnd()*W,py=rnd()*H;
        const q=whaleAt(px,py),s=q[0],t=q[1],d=q[2];
        if(d>0.08)continue;
        const spineW=Math.exp(-Math.pow((t-.005)/.08,2));
        const tailW=sm(.26,.44,s);
        const headW=Math.exp(-Math.pow((s+.32)/.16,2));
        const edgeW=Math.exp(-Math.pow((d+0.015)/0.055,2));
        if(rnd()>Math.min(1,.08+.72*Math.max(spineW*.58,tailW*.75,headW*.62,edgeW*.24)))continue;
        const dsz=(.9+Math.pow(rnd(),2)*2.0)*u;
        g.globalAlpha=.16;g.drawImage(sprites[qstar%6],px-10*dsz,py-10*dsz,20*dsz,20*dsz);
        g.globalAlpha=.78;g.beginPath();g.arc(px,py,dsz*.62,0,Math.PI*2);g.fillStyle=qstar%3?'#e9fbff':'#ffe6c0';g.fill();
        if(rnd()<.28){g.globalAlpha=.35;g.drawImage(flareSprite,px-7*dsz,py-.26*dsz,14*dsz,.52*dsz);g.drawImage(flareSprite,px-.2*dsz,py-5.5*dsz,.4*dsz,11*dsz);}
        qstar++;
      }
      // 4) 亮星与光晕：完全沿用初始版的 200 颗亮星/流星式星芒
      for(let i=0;i<200;i++){
        let px=rnd()*W,py=rnd()*H,d=(.18+Math.pow(rnd(),5))*(i<48?2.6:1.25)*u;
        g.globalAlpha=.23;g.drawImage(sprites[i%6],px-12*d,py-12*d,24*d,24*d);
        g.globalAlpha=.78;g.drawImage(sprites[i%6],px-3*d,py-3*d,6*d,6*d);
        if(d>1.86*u){g.globalAlpha=.49;g.drawImage(flareSprite,px-10*d,py-.38*d,20*d,.76*d);g.drawImage(flareSprite,px-.29*d,py-8*d,.58*d,16*d)}
      }
      g.globalAlpha=1;g.globalCompositeOperation='source-over'
    }

  function buildBackdrop(detail=true) {
    backdrop.width = Math.round(W * DPR);
    backdrop.height = Math.round(H * DPR);
    const g = backdrop.getContext('2d');
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.fillStyle = '#03040a';
    g.fillRect(0, 0, W, H);

    const neb = g.createRadialGradient(W * 0.5, H * 0.46, 0, W * 0.5, H * 0.46, Math.max(W, H) * 0.7);
    neb.addColorStop(0, 'rgba(34, 50, 104, 0.34)');
    neb.addColorStop(0.5, 'rgba(18, 26, 58, 0.15)');
    neb.addColorStop(1, 'rgba(3, 4, 10, 0)');
    g.fillStyle = neb;
    g.fillRect(0, 0, W, H);

    g.globalCompositeOperation = 'lighter';
    g.save();
    g.translate(W / 2, H / 2);
    g.rotate(-0.36);
    g.scale(Math.max(W, H) * 1.0, Math.max(W, H) * 0.135);
    const band = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    band.addColorStop(0.00, 'rgba(118, 152, 246, 0.22)');
    band.addColorStop(0.38, 'rgba(88, 114, 214, 0.10)');
    band.addColorStop(0.72, 'rgba(64, 78, 168, 0.03)');
    band.addColorStop(1.00, 'rgba(0, 0, 0, 0)');
    g.fillStyle = band;
    g.beginPath();
    g.arc(0, 0, 1, 0, TAU);
    g.fill();
    g.restore();

    // 极光副带：偏青色、略偏离主带，带一点紫罗兰反侧光，冷色科幻感
    const unit0 = Math.max(W, H);
    g.save();
    g.translate(W / 2, H / 2);
    g.rotate(-0.36);
    g.translate(unit0 * 0.10, unit0 * 0.05);
    g.scale(unit0 * 0.82, unit0 * 0.075);
    const aurora = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    aurora.addColorStop(0.00, 'rgba(96, 218, 230, 0.09)');
    aurora.addColorStop(0.45, 'rgba(110, 170, 250, 0.045)');
    aurora.addColorStop(1.00, 'rgba(0, 0, 0, 0)');
    g.fillStyle = aurora;
    g.beginPath();
    g.arc(0, 0, 1, 0, TAU);
    g.fill();
    g.restore();
    g.save();
    g.translate(W / 2, H / 2);
    g.rotate(-0.36);
    g.translate(-unit0 * 0.16, -unit0 * 0.055);
    g.scale(unit0 * 0.66, unit0 * 0.06);
    const violet = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    violet.addColorStop(0.00, 'rgba(168, 132, 255, 0.07)');
    violet.addColorStop(1.00, 'rgba(0, 0, 0, 0)');
    g.fillStyle = violet;
    g.beginPath();
    g.arc(0, 0, 1, 0, TAU);
    g.fill();
    g.restore();

    // 边缘暗角：视线收拢到中央，海报感
    g.globalCompositeOperation = 'source-over';
    const vig = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.40, W / 2, H / 2, unit0 * 0.72);
    vig.addColorStop(0, 'rgba(2, 3, 8, 0)');
    vig.addColorStop(1, 'rgba(1, 2, 6, 0.52)');
    g.fillStyle = vig;
    g.fillRect(0, 0, W, H);
    if(detail)deposit(g);
  }

  // ---------- 双鱼座星图（暗处理背景层）：经典星图，压暗后沉在星空里，不抢星鲸 ----------
  let piscesSprite = null, piscesW = 0, piscesH = 0;
  const PISCES_STARS = [
    [-0.82, 0.10, 1.10, 1], [-0.72, 0.035, 0.90, 1], [-0.61, 0.075, 1.00, 2], [-0.585, 0.185, 0.85, 2],
    [-0.655, 0.275, 0.90, 2], [-0.775, 0.285, 0.85, 1], [-0.845, 0.205, 0.80, 1],
    [-0.10, 0.02, 1.45, 0],
    [-0.36, 0.06, 0.80, 1],
    [0.12, -0.12, 0.95, 2], [0.38, -0.30, 0.90, 1], [0.62, -0.36, 1.25, 0],
    [0.82, -0.26, 1.10, 2], [0.72, -0.10, 0.85, 2], [0.50, -0.02, 0.95, 1], [0.26, 0.02, 0.80, 1],
    [0.30, 0.24, 0.70, 2], [-0.18, -0.24, 0.70, 2],
  ];
  function tracePisces(g, cx0, cy0, sc) {
    const k = Math.max(.38, sc / 499.2), pt = i => [cx0 + sc * PISCES_STARS[i][0], cy0 + sc * PISCES_STARS[i][1]];
    const outline = [[0, 1, 2, 3, 4, 5, 6, 0], [2, 8, 7, 9], [9, 10, 11, 12, 13, 14, 15, 9]];
    g.save(); g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const path of outline) {
      g.beginPath();
      for (let j = 0; j < path.length; j++) { const [x, y] = pt(path[j]); j ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.lineWidth = 5.3 * k; g.strokeStyle = '#2f6fbe'; g.globalAlpha = .04; g.stroke();
      g.lineWidth = Math.max(.7, 1.5 * k); g.strokeStyle = '#6fa6d8'; g.globalAlpha = .20; g.stroke();
    }
    for (let i = 0; i < 16; i++) {
      const [x, y] = pt(i), star = PISCES_STARS[i], key = [0, 7, 11, 12].includes(i), unit = k * star[2];
      g.save(); g.translate(x, y);
      const rad = (key ? 42 : 28) * unit;
      const halo = g.createRadialGradient(0, 0, 0, 0, 0, rad);
      halo.addColorStop(0, '#c7ecff'); halo.addColorStop(.10, '#8fd0f5'); halo.addColorStop(.28, 'rgba(72,150,220,.38)'); halo.addColorStop(.58, 'rgba(60,110,220,.10)'); halo.addColorStop(1, 'rgba(60,100,220,0)');
      g.globalAlpha = key ? .34 : .25; g.fillStyle = halo; g.fillRect(-rad, -rad, rad * 2, rad * 2);
      g.globalAlpha = .62; g.beginPath(); g.arc(0, 0, (key ? 3.4 : 2.6) * unit, 0, Math.PI * 2); g.fillStyle = '#cdeeff'; g.fill();
      if (key || i === 2 || i === 5 || i === 9 || i === 14) {
        g.globalAlpha = key ? .40 : .26;
        for (let a2 = 0; a2 < 4; a2++) {
          const length = (key ? 26 : 16) * unit * (a2 % 2 ? .86 : 1);
          const flare = g.createLinearGradient(0, 0, length, 0);
          flare.addColorStop(0, '#dff8ff'); flare.addColorStop(.38, 'rgba(160,214,245,.62)'); flare.addColorStop(1, 'rgba(90,160,230,0)');
          g.fillStyle = flare; g.beginPath(); g.moveTo(0, -2.2 * unit); g.quadraticCurveTo(length * .12, -.75 * unit, length, 0); g.quadraticCurveTo(length * .12, .75 * unit, 0, 2.2 * unit); g.fill(); g.rotate(Math.PI / 2);
        }
      }
      g.restore();
    }
    g.restore();
  }

  function buildPisces() {
    piscesW = Math.max(140, Math.min(W, H) * 0.52);
    piscesH = piscesW * 0.56;
    const c = document.createElement('canvas');
    c.width = Math.round(piscesW * DPR);
    c.height = Math.round(piscesH * DPR);
    const g = c.getContext('2d');
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    const cx0 = piscesW / 2, cy0 = piscesH / 2, sc = piscesW / 2;
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < PISCES_STARS.length; i++) {
      const [x, y, size, ci] = PISCES_STARS[i];
      const px = cx0 + x * sc, py = cy0 + y * sc;
      const gd = size * 44;
      g.globalAlpha = 0.09;
      g.drawImage(sprites[ci], px - gd / 2, py - gd / 2, gd, gd);
      const d = size * 21;
      g.globalAlpha = 0.62;
      g.drawImage(sprites[ci], px - d / 2, py - d / 2, d, d);
      const cd = size * 8;
      g.globalAlpha = 0.72;
      g.drawImage(sprites[0], px - cd / 2, py - cd / 2, cd, cd);
    }
    tracePisces(g, cx0, cy0, sc);
    piscesSprite = c;
  }

  // 竖屏布局：树可以更大一些、整体略下移，给左上标题和顶部星星留出空间
  function isPortrait() {
    return H > W * 1.12;
  }

  function updateTeleParts() {
    if (!teleParts) return;
    teleParts.textContent = String(tree.length + galaxy.length + snow.length + dust.length).padStart(4, '0');
  }

  const glint=(()=>{
    const c=document.createElement('canvas');c.width=c.height=192;
    const g=c.getContext('2d');g.translate(96,96);g.globalCompositeOperation='lighter';
    for(let i=0;i<4;i++){
      const f=g.createLinearGradient(0,0,96,0);f.addColorStop(0,'#fffbe8');f.addColorStop(.21,'rgba(255,212,135,.75)');f.addColorStop(1,'rgba(255,176,79,0)');
      g.fillStyle=f;g.beginPath();g.moveTo(0,-9);g.quadraticCurveTo(5,-1.5,96,0);g.quadraticCurveTo(5,1.5,0,9);g.fill();g.rotate(Math.PI/2)
    }
    return c
  })();
  // WebGL2：每个粒子、线段或光束只提交一个实例，沿用原有投影和颜色。
  // 只实现此场景使用的图元。未启用 GPU 时走原生 Canvas 2D。
  class Segments {
    constructor(){this.a=[]}
    moveTo(x,y){this.x=x;this.y=y}
    lineTo(x,y){this.a.push(this.x,this.y,x,y);this.moveTo(x,y)}
    reset(){this.a.length=0}
  }
  // 一条由体表采样组成的鲸。尾柄与两片尾鳍随运动相位作上下摆动。
  function pelagicLife(gl,compile,program){
    let seed=9084;
    const r=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
    const verts=[];
    function dot(x,y,z,lamp,size,fin=0){verts.push(x,y,z,lamp,size,r()*6.28,fin,r())}
    const spine=u=>.018+.026*Math.sin(u*6)-.065*Math.sin(u*Math.PI)+.178*u**5;
    const thick=u=>.119*Math.sqrt(1-(1-u)**15)*(1-u**1.36)**1.26+.014*u;
    function skin(u,a,l,d,edge=0){
      const w=thick(u),sx=u-.49;
      dot(sx,spine(u)+Math.sin(a)*w,Math.cos(a)*w*.86,l,d,edge);
    }
    for(let i=0;i<27000;i++){
      const u=r(),a=r()*6.283;
      const rim=.26+.8*Math.abs(Math.sin(a))**6;
      skin(u,a,(.09+r()**3*.60)*rim,.39+r()**4*1.5);
    }
    for(let j=0;j<38;j++){
      const a=(j/37-.5)*Math.PI;
      for(let i=0;i<316;i++){
        const u=(i+r()*.85)/316;
        skin(u,a+.23*Math.sin(u*5+.3*a),(.09+.26*r())*(j%5===0?1.65:.76),.75);
      }
    }
    for(let j=0;j<3;j++)for(let i=0;i<860;i++){
      const u=i/860;
      skin(u,j===2?-.12-.68*u:j?1.58:-1.57,.48+r()*.52,.72);
    }
    // 颌下褶纹、鳍与侧面的星点。
    for(let j=0;j<9;j++)for(let i=0;i<186;i++){
      const u=i/186;
      skin(.015+u*(.47-j*.018),-.35-j*.115-u*.56,.21+.27*r(),.76);
    }
    for(let i=0;i<340;i++){const u=i/340;skin(.01+.29*u,-.08-.31*Math.sin(u*2.5),.69,.91)}
    skin(.217,.04,1.9,5.1,2);
    function fin(x0,y0,z0,x1,y1,z1,width,curve,up,wing){
      for(let k=0;k<5100;k++){
        const u=r(),v=k<860?(k%2?-1:1):2*r()-1;
        const b=Math.sin(u*Math.PI);
        const d=width*(b**.75)*v;
        dot(x0+(x1-x0)*u+curve*b+d,
          y0+(y1-y0)*u+up*b+d*.18,
          z0+(z1-z0)*u+d*.27,(k<860?.7:.17)*(.34+r()),.66+r()*.58,wing);
      }
    }
    fin(-.212,-.086,.069,.042,-.295,.252,.044,-.017,-.026,1);
    fin(-.21,-.062,-.079,-.011,-.174,-.24,.038,-.028,-.022,1);
    fin(.174,spine(.66)+.058,0,.251,spine(.64)+.117,0,.027,-.011,.006,0);
    for(const s of [-1,1])fin(.488,spine(.98),0,.603,spine(.98)+s*.095,s*.18,.053,-.053,.007,0);
    // 漂流微粒与地平线处的等深线。
    for(let i=0;i<780;i++)dot(r(),r(),r(),.06+r()*.49,.5+r()**4*2.6,3);
    for(let j=0;j<18;j++)for(let i=0;i<460;i++)dot(i/459,j/17,r(),.11+r()*.21,.80+r()*.62,4);
    const fish=gl.createProgram();
    compile(gl.VERTEX_SHADER,`#version 300 es
      precision highp float;
      layout(location=0) in vec4 q;
      layout(location=1) in vec4 d;
      uniform vec4 vp;
      uniform vec4 tide;
      out vec3 light;
      void main(){
        float t=vp.z,h=vp.w;
        vec2 p;float sz=d.x;float a=q.w;
        float pulse=.72+.28*cos(d.y+t*(.7+d.w));
        if(d.z>3.5){
          float f=q.y,x=q.x;
          float slope=.048*sin(x*9.+f*3.6-.58*t)+.016*sin(x*24.+f*4.+.45*t);
          p=vec2(x,.91+f*.092+slope-.15*pow(abs(x-.5)*2.,2.));
          light=mix(vec3(.12,.86,1.),vec3(.45,.27,1.),x)*a*(.45+.5*h)*(.43+.55*cos(x*5.+f*2.+t*.37)*.5);
        }else if(d.z>2.5){
          p=vec2(fract(q.x+sin(t*.22+d.y)*.014),fract(q.y-t*.012*(.21+q.z)));
          p+=tide.xy*(.6+q.z*1.6);
          light=mix(vec3(.1,.81,.95),vec3(.51,.38,1.),q.z)*pulse*a;
          sz*=1.55;
        }else{
          float u=clamp(q.x+.49,0.,1.);
          float flap=(.014+.043*u)*sin(t*.88-u*5.4);
          vec3 v=q.xyz;
          v.y+=flap+u*u*.058*sin(1.22*t-u*3.1)+d.z*min(1.,abs(v.z)*5.)*.033*cos(t);
          float pitch=.21+.08*sin(t*.49);
          float z=v.z*cos(pitch)-v.y*sin(pitch);
          float y=v.y*cos(pitch)+v.z*sin(pitch);
          float yaw=-.24+.20*sin(.28*t);
          float x=v.x*cos(yaw)+z*sin(yaw);
          z=z*cos(yaw)-v.x*sin(yaw);
          float scale=min(vp.x*.48,vp.y*.81);
          if(vp.y>vp.x*1.03)scale=vp.x*.81;
          float displace=1.-h;
          p=vec2(.526+.016*cos(t*.17),vp.y>vp.x*1.03?.400:.357);
          p+=vec2(x,-y)*scale/vp.xy*(1.+.44*z);
          p+=vec2(.095,-.05)*displace+tide.xy*1.55;
          float wave=pow(.5+.5*sin(u*8.-t*1.31+d.y*.25),5.);
          a*=mix(.25,1.,h)*(.62+.4*pulse+.43*wave)*(.92+z*2.3);
          light=mix(vec3(.19,.88,1.),vec3(.45,.37,1.),smoothstep(.18,.97,u))*a;
          if(d.z>1.5)light=vec3(1.,.98,.77);
        }
        gl_Position=vec4((p-.5)*vec2(2.,-2.),0.,1.);
        gl_PointSize=max(1.,sz*vp.x/1350.*tide.z);
      }`,fish);
    compile(gl.FRAGMENT_SHADER,`#version 300 es
      precision highp float;
      in vec3 light;
      out vec4 pixel;
      void main(){vec2 p=gl_PointCoord-.5;float v=max(0.,1.-4.*dot(p,p));pixel=vec4(light*v,0.);}
    `,fish);
    gl.linkProgram(fish);
    if(!gl.getProgramParameter(fish,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(fish));
    const u=gl.getUniformLocation(fish,'vp'),v=gl.getUniformLocation(fish,'tide');
    const vao=gl.createVertexArray(),old=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
    gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    const count=verts.length/8;gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);
    for(let k=0;k<2;k++){gl.enableVertexAttribArray(k);gl.vertexAttribPointer(k,4,gl.FLOAT,false,32,16*k)}
    gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,old);
    return function(t,h,x,y){
      gpu.flush();gl.useProgram(fish);gl.bindVertexArray(vao);
      gl.uniform4f(u,W,H,t,h);gl.uniform4f(v,x/W,y/H,DPR,0);
      gl.drawArrays(gl.POINTS,0,count);
      gl.bindVertexArray(null);gl.useProgram(program)
    }
  }


  function initBatch(surface){
    const gl=surface.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,
      premultipliedAlpha:true,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:true});
    if(!gl)return null;
    const program=gl.createProgram();
    const compile=(type,source,target=program)=>{
      const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);
      gl.attachShader(target,sh);gl.deleteShader(sh);
    };
    compile(gl.VERTEX_SHADER,`#version 300 es
      precision highp float;
      layout(location=0) in vec4 pose;
      layout(location=1) in vec4 shape;
      layout(location=2) in vec4 params;
      layout(location=3) in vec4 color;
      uniform vec2 view;
      out vec2 st;
      flat out vec4 q;
      flat out vec4 data;
      flat out vec4 tint;
      void main(){
        st=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));
        vec2 v=(st-.5)*shape.xy;
        vec2 p=pose.xy+v.x*pose.zw+v.y*vec2(-pose.w,pose.z);
        gl_Position=vec4((p/view-.5)*vec2(2.,-2.),0.,1.);
        q=shape; data=params; tint=color;
      }`);
    compile(gl.FRAGMENT_SHADER,`#version 300 es
      precision highp float;
      in vec2 st;
      flat in vec4 q;
      flat in vec4 data;
      flat in vec4 tint;
      uniform sampler2D atlas, sky, stars, lastSky;
      uniform float aa;
      uniform float skyMix;
      uniform vec2 sea;
      out vec4 result;
      float edge(float d){return clamp(.5-d/aa,0.,1.);}
      float line(float halfw,float y){return edge(y-halfw)*min(1.,halfw*2./aa);}
      void main(){
        int kind=int(q.z+.5);
        vec2 p=(st-.5)*q.xy;
        vec3 rgb=tint.rgb*tint.a;
        if(kind==0){
          rgb*=textureLod(atlas,data.xy+st*data.zw,0.).rgb;
        }else if(kind==1){
          rgb*=edge(length(p)-q.w)*min(1.,q.w*2./aa);
        }else if(kind==6){
          vec2 uv=st-data.xy;
          // 视差边缘镜像取样，避免边缘星粒被拉成水平亮线。
          uv=1.-abs(1.-abs(uv));
          rgb=textureLod(sky,uv,0.).rgb;
          if(skyMix<1.)rgb=mix(textureLod(lastSky,uv,0.).rgb,rgb,skyMix);
          // Surface caustics, depth haze and light shafts in the water column.
          vec2 p=st;
          float time=sea.x;
          float distanceToLight=abs(p.x-.54);
          float axis=(p.x-.52)/(.59+p.y*.86);
          float rib=axis*18.+time*.09;
          float drift=sin(rib-time*.24)+.39*sin(rib*2.3+time*.21);
          float shafts=max(0.,.55+.32*drift)*exp(-p.y*6.4-axis*axis*3.4);
          float broad=exp(-p.y*5.1-axis*axis*4.6);
          float haze=.6+.4*sin(p.x*26.+time*.22+sin(p.y*60.-time*.13));
          float water=haze*exp(-p.y*24.-axis*axis*2.);
          float bg=.62+.25*sea.y;
          vec3 ink=mix(vec3(.38,.88,1.),vec3(.76,.58,1.),smoothstep(.18,.87,p.x));
          rgb=rgb*mix(ink,vec3(1.),.46)*bg;
          rgb+=vec3(.009,.056,.115)*broad+vec3(.013,.109,.159)*shafts;
          rgb+=vec3(.007,.027,.040)*water;
          rgb+=vec3(.007,.035,.073)*(1.-p.y);
          float floorLight=exp(-abs(p.y-.883)*14.-distanceToLight*3.);
          rgb+=mix(vec3(.008,.13,.20),vec3(.064,.038,.16),p.x)*floorLight;
          rgb*=.49+.51*smoothstep(.0,.28,min(p.x,1.-p.x));

        }else if(kind==7){
          rgb*=textureLod(stars,st,0.).rgb;
        }else if(kind==9){
          float r2=dot(st-.5,st-.5)*4.;
          float a=(1.-smoothstep(.06,1.,r2))*tint.a;
          result=vec4(vec3(.009,.024,.081)*a,a);return;
        }else if(kind==10){
          vec4 orb=textureLod(atlas,data.xy+st*data.zw,0.);
          float r=length(st-.5)*6.8;
          result=vec4(orb.rgb*tint.a,(1.-smoothstep(.94,1.04,r))*.91*tint.a);return;
        }else if(kind==8){
          vec2 vis=clamp((data.xy*.5-abs(p))/aa+.5,0.,1.);
          vis=min(vis,data.xy/aa);rgb*=vis.x*vis.y;
        }else{
          float len=data.x;
          float x=p.x+len*.5;
          float u=clamp(x/max(.0001,len),0.,1.);
          float y=abs(p.y);
          float dx=max(0.,abs(p.x)-.5*len);
          if(kind==4){
            // 同一条二次曲线上的柔光、亮芯、白芯和流动的虚点，合并为一次着色。
            float s=q.w;
            y=abs(p.y-data.y*4.*u*(1.-u));
            float d=length(vec2(dx,y));
            float mid=1.-smoothstep(.56,.98,u),core=1.-smoothstep(.14,.75,u);
            float halo=.042*line(2.4*s,d)+.24*line(.625*s,d);
            float light=halo+.12*line(1.25*s,d)*mid+.64*line(.9*s,d)*core;
            float dotX=max(0.,abs(mod(x+data.z+2.4,6.05)-3.025)-.625);
            float white=(.16*line(.39*s,d)+.30*line(.675*s,length(vec2(dotX,d))))*core;
            rgb=(rgb*light+vec3(.965,.984,1.)*white*tint.a)*(1.-smoothstep(.42,1.,u));
            rgb+=tint.rgb*tint.a*.14*exp(-.64*d*d)*(1.-u);
          }else if(kind==5){
            float b=data.y;
            float f=mix(.14*b*min(1.,u/.55),.38*b,clamp((u-.55)/.35,0.,1.));
            float head=smoothstep(.90,1.,u);
            float width=q.w*pow(max(0.,sin(3.14159*u)),.85)*(.55+.45*u)*(.8+.2*b);
            rgb=mix(rgb,vec3(.957,.984,1.)*tint.a,head)*mix(f,.55,head)*
                (line(width*.5,y)+.10*tint.a*b*line(q.w*2.3,y));
          }else{
            float d=data.y>.5?length(vec2(y,dx)):y;
            float v=line(q.w*.5,d);
            if(data.y<.5)v*=edge(abs(p.x)-len*.5);
            if(kind==3)v*=u;
            rgb*=v;
          }
        }
        result=vec4(rgb,0.);
      }`);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const uniform=n=>gl.getUniformLocation(program,n);
    const view=uniform('view'), aa=uniform('aa'), skyMix=uniform('skyMix'),sea=uniform('sea');
    const cap=16384, buffer=new Float32Array(cap*16);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,buffer.byteLength,gl.DYNAMIC_DRAW);
    for(let i=0;i<4;i++){
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i,4,gl.FLOAT,false,64,i*16);gl.vertexAttribDivisor(i,1);
    }
    const tex=['atlas','sky','stars','lastSky'].map((name,i)=>{
      gl.uniform1i(uniform(name),i);
      const a=gl.createTexture();gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,a);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      return a;
    });
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    function upload(i,pic){
      gl.activeTexture(gl.TEXTURE0+i);
      gl.bindTexture(gl.TEXTURE_2D,tex[i]);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,pic);
    }
    // 小贴图只上传一次，边缘留出双线性采样的间距。
    const sheet=document.createElement('canvas');sheet.width=sheet.height=1024;
    const pen=sheet.getContext('2d');
    let ix=2,iy=2,row=0;
    for(const s of [...sprites,glint,flareSprite,puffSprite,mistSprite,...ornTextures,warpMist,auraMist]){
      const w=s.width,h=s.height;
      if(ix+w>1022){iy+=row+4;ix=2;row=0}
      if(iy+h>1022)throw Error('atlas overflow');
      pen.drawImage(s,ix,iy);
      s.uv=[ix/1024,iy/1024,w/1024,h/1024];
      ix+=w+4;row=Math.max(row,h);
    }
    upload(0,sheet);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    const white=[1,1,1,1], colors=new Map();
    function rgb(c){
      if(typeof c!=='string')return c;
      let v=colors.get(c);if(v)return v;
      if(c[0]==='#')v=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
      else v=c.match(/[\d.]+/g).map(Number);
      v=[v[0]/255,v[1]/255,v[2]/255,v.length>3?v[3]:1];
      if(colors.size<180)colors.set(c,v);
      return v;
    }
    const hues=BEAM_HUES.map(v=>[v[0]/255,v[1]/255,v[2]/255,1]);
    let n=0,fadeAt=-1e5,releaseSky=false;
    function flush(){
      if(!n)return;
      gl.bufferSubData(gl.ARRAY_BUFFER,0,buffer,0,n*16);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n);n=0;
    }
    function put(x,y,c,s,w,h,type,k,a,b,d,e,col,alpha){
      if(alpha<=.0001)return;
      if(n===cap)flush();
      const i=n++*16;
      buffer[i]=x;buffer[i+1]=y;buffer[i+2]=c;buffer[i+3]=s;
      buffer[i+4]=w;buffer[i+5]=h;buffer[i+6]=type;buffer[i+7]=k;
      buffer[i+8]=a;buffer[i+9]=b;buffer[i+10]=d;buffer[i+11]=e;
      buffer[i+12]=col[0];buffer[i+13]=col[1];buffer[i+14]=col[2];buffer[i+15]=alpha*col[3];
    }
    const unit=[0,0,1,1];
    const path=new Segments(), stack=[];
    let tx=0,ty=0,cs=1,sn=0,kx=1,ky=1,sp=0;
    const glowColors=[0,0,0,1];
    function gradient(x,y,ex,ey){
      const stops=[],dx=ex-x,dy=ey-y,inv=1/(dx*dx+dy*dy||1);
      return {
        addColorStop(u,c){stops.push([u,rgb(c)])},
        at(px,py){
          const u=clamp(((px-x)*dx+(py-y)*dy)*inv,0,1);
          let i=1;while(i<stops.length-1 && u>stops[i][0])i++;
          const lo=stops[i-1],hi=stops[i],f=(u-lo[0])/(hi[0]-lo[0]);
          for(let j=0;j<4;j++)glowColors[j]=lo[1][j]*(1-f)+hi[1][j]*f;
          return glowColors;
        }
      }
    }
    function segment(x,y,X,Y,width,col,opacity,kind=2,round=0,breath=1){
      const dx=X-x,dy=Y-y,len=Math.sqrt(dx*dx+dy*dy);
      if(len<.01)return;
      const h=kind===5?width*4.6:width;
      put((x+X)*.5,(y+Y)*.5,dx/len,dy/len,len+(round?width:0)+2/DPR,h+2/DPR,kind,width,len,kind===5?breath:round,0,0,col,opacity);
    }
    return {
      gl,flush,segment,createLinearGradient:gradient,
      needles:bindNeedles(gl,compile,program),
      ocean:pelagicLife(gl,compile,program),
      veil(x,y,w,h,a){put(x,y,1,0,2*w,2*h,9,0,0,0,0,0,white,a)},
      globalAlpha:1,lineWidth:1,lineCap:'butt',fillStyle:'#ffffff',strokeStyle:'#ffffff',
      background(pic,transition){
        if(transition){
          [tex[1],tex[3]]=[tex[3],tex[1]];
          gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,tex[3]);
        }
        upload(1,pic);fadeAt=transition?performance.now():-1e5;releaseSky=transition;
      },
      constellation(pic){upload(2,pic)},
      start(x,y,now){
        gl.viewport(0,0,surface.width,surface.height);gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(view,W,H);gl.uniform2f(sea,now*.001,rot.dis);gl.uniform1f(aa,1/DPR);
        gl.uniform1f(skyMix,ramp((now-fadeAt)/450));
        if(releaseSky&&now-fadeAt>480){
          gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,tex[3]);
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
          releaseSky=false;
        }
        put(W*.5,H*.5,1,0,W,H,6,0,x/W,y/H,0,0,white,1);
        this.globalAlpha=1
      },
      save(){
        const o=stack[sp]||(stack[sp]={});sp++;
        o.tx=tx;o.ty=ty;o.cs=cs;o.sn=sn;o.kx=kx;o.ky=ky;o.a=this.globalAlpha;
        o.f=this.fillStyle;o.s=this.strokeStyle;o.w=this.lineWidth;o.cap=this.lineCap;
      },
      restore(){
        const o=stack[--sp];
        tx=o.tx;ty=o.ty;cs=o.cs;sn=o.sn;kx=o.kx;ky=o.ky;this.globalAlpha=o.a;
        this.fillStyle=o.f;this.strokeStyle=o.s;this.lineWidth=o.w;this.lineCap=o.cap;
      },
      translate(x,y){tx=x;ty=y},
      rotate(a){cs=Math.cos(a);sn=Math.sin(a)},
      scale(x,y){kx=x;ky=y},
      drawImage(img,x,y,w,h){
        const star=img===piscesSprite,v=star?unit:img.uv;
        const ax=(x+w*.5)*kx,ay=(y+h*.5)*ky;
        put(tx+cs*ax-sn*ay,ty+sn*ax+cs*ay,cs,sn,w*kx,h*ky,star?7:img.orb?10:0,0,v[0],v[1],v[2],v[3],white,this.globalAlpha);
      },
      fillRect(x,y,w,h){
        if(x>W||y>H||x+w<0||y+h<0)return;
        put(x+w*.5,y+h*.5,1,0,w+2/DPR,h+2/DPR,8,0,w,h,0,0,rgb(this.fillStyle),this.globalAlpha)
      },
      beginPath(){path.reset()},
      moveTo(x,y){path.moveTo(x,y)},
      lineTo(x,y){path.lineTo(x,y)},
      ellipse(x,y,w,h){
        const count=Math.min(220,Math.max(64,Math.ceil(w*.32)));
        path.moveTo(x+w,y);
        for(let i=1;i<=count;i++){
          const a=i*TAU/count;path.lineTo(x+w*Math.cos(a),y+h*Math.sin(a));
        }
      },
      arc(x,y,r){this.x=x;this.y=y;this.radius=r},
      fill(){
        const r=this.radius,d=2*r+2/DPR;
        put(this.x,this.y,1,0,d,d,1,r,0,0,0,0,rgb(this.fillStyle),this.globalAlpha)
      },
      stroke(p=path){
        const v=p.a,col=rgb(this.strokeStyle),line=this.lineWidth;
        for(let i=0;i<v.length;i+=4){
          const x=v[i],y=v[i+1],X=v[i+2],Y=v[i+3];
          segment(x,y,X,Y,line,!Array.isArray(col)?col.at((x+X)*.5,(y+Y)*.5):col,this.globalAlpha,2,this.lineCap==='round'&&line<2?1:0);
        }
      },
      beam(x,y,X,Y,mx,my,k,hue,power,phase){
        const dx=X-x,dy=Y-y,L=Math.sqrt(dx*dx+dy*dy);
        if(L<.08)return;
        const c=dx/L,s=dy/L,midX=(x+X)*.5,midY=(y+Y)*.5;
        const bend=(my-midY)*c-(mx-midX)*s;
        const pad=5*k+2/DPR;
        put(midX,midY,c,s,L+pad,pad+2*Math.abs(bend),4,k,L,bend,phase,0,hues[hue],power)
      }
    }
  }

  // 对固定色阶的彩球和径向雾只绘制一次。动态透视、亮度、脉冲仍逐帧计算。
  function makeTile(n,painter){
    const s=document.createElement('canvas');s.width=s.height=n;
    painter(s.getContext('2d'),n);return s;
  }
  const ornTextures=ORN_PALETTES.map(pal=>makeTile(128,(ctx,n)=>{
    const R=n/6.8,sx=n/2,sy=n/2,depth=.6,tw=1,ornFade=1;
    ctx.globalCompositeOperation='lighter';
            // 柔光：用彩球本身的主色晕开
        const gl = ctx.createRadialGradient(sx, sy, 0, sx, sy, R * 3.4);
        gl.addColorStop(0.00, `rgba(${pal.mid[0]}, ${pal.mid[1]}, ${pal.mid[2]}, 0.42)`);
        gl.addColorStop(0.42, `rgba(${pal.hi[0]}, ${pal.hi[1]}, ${pal.hi[2]}, 0.14)`);
        gl.addColorStop(1.00, 'rgba(0, 0, 0, 0)');
        ctx.globalAlpha = (0.24 + 0.30 * depth) * ornFade * tw;
        ctx.fillStyle = gl;
        ctx.fillRect(sx - R * 3.4, sy - R * 3.4, R * 6.8, R * 6.8);
        // 玻璃/金属球体
        const g = ctx.createRadialGradient(sx - R * 0.34, sy - R * 0.40, R * 0.06, sx, sy, R * 1.02);
        g.addColorStop(0.00, `rgb(${pal.hi[0]}, ${pal.hi[1]}, ${pal.hi[2]})`);
        g.addColorStop(0.34, `rgb(${pal.mid[0]}, ${pal.mid[1]}, ${pal.mid[2]})`);
        g.addColorStop(0.80, `rgb(${pal.lo[0]}, ${pal.lo[1]}, ${pal.lo[2]})`);
        g.addColorStop(1.00, `rgba(${Math.round(pal.lo[0] * 0.55)}, ${Math.round(pal.lo[1] * 0.55)}, ${Math.round(pal.lo[2] * 0.55)}, 1)`);
        ctx.globalAlpha = ornFade * (0.72 + 0.28 * tw);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(sx, sy, R, 0, TAU); ctx.fill();
        // 高清高光：小白点 + 斜向反光弧
        ctx.globalAlpha = Math.min(1, 0.92 * ornFade);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
        ctx.beginPath(); ctx.arc(sx - R * 0.36, sy - R * 0.40, Math.max(0.55, R * 0.19), 0, TAU); ctx.fill();
        ctx.globalAlpha = Math.min(1, 0.46 * ornFade);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.lineWidth = Math.max(0.7, R * 0.09);
        ctx.beginPath(); ctx.arc(sx, sy, R * 0.78, Math.PI * 1.03, Math.PI * 1.42); ctx.stroke();
        // 底部环境反光
        ctx.globalAlpha = 0.26 * ornFade;
        ctx.fillStyle = `rgb(${pal.hi[0]}, ${pal.hi[1]}, ${pal.hi[2]})`;
        ctx.beginPath(); ctx.arc(sx + R * 0.30, sy + R * 0.34, Math.max(0.45, R * 0.13), 0, TAU); ctx.fill();
  }));
  const warpMist=makeTile(256,(ctx,n)=>{
    ctx.translate(n/2,n/2);ctx.scale(n/2,n/2);
    const wa=1;
          const bl = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      bl.addColorStop(0.00, `rgba(255, 244, 255, ${(0.075 * wa).toFixed(3)})`);
      bl.addColorStop(0.22, `rgba(255, 194, 236, ${(0.060 * wa).toFixed(3)})`);
      bl.addColorStop(0.42, `rgba(196, 164, 255, ${(0.050 * wa).toFixed(3)})`);
      bl.addColorStop(0.60, `rgba(140, 190, 255, ${(0.040 * wa).toFixed(3)})`);
      bl.addColorStop(0.78, `rgba(130, 242, 226, ${(0.024 * wa).toFixed(3)})`);
      bl.addColorStop(1.00, 'rgba(120, 220, 255, 0)');
    ctx.fillStyle=bl;ctx.fillRect(-1,-1,2,2)
  });
  const auraMist=makeTile(256,(ctx,n)=>{
    ctx.translate(n/2,n/2);ctx.scale(n/2,n/2);
    const env=1;
          const aura = ctx.createRadialGradient(0, 0, 0.04, 0, 0, 1);
      aura.addColorStop(0.00, `rgba(255, 244, 255, ${(0.035 * env).toFixed(3)})`);
      aura.addColorStop(0.28, `rgba(214, 190, 255, ${(0.075 * env).toFixed(3)})`);
      aura.addColorStop(0.52, `rgba(150, 206, 255, ${(0.055 * env).toFixed(3)})`);
      aura.addColorStop(0.76, `rgba(128, 244, 226, ${(0.035 * env).toFixed(3)})`);
      aura.addColorStop(1.00, 'rgba(120, 210, 255, 0)');
    ctx.fillStyle=aura;ctx.fillRect(-1,-1,2,2)
  });
  // 较旧浏览器的光束缓存，不在每帧重新描摹多层虚线。
  const beamTiles=BEAM_HUES.map(([r,g,b])=>makeTile(128,(c,n)=>{
    c.save();c.translate(0,64);c.lineCap='round';
    c.strokeStyle='rgb('+r+','+g+','+b+')';
    for(const [a,w,end] of [[.042,76,128],[.24,20,128],[.12,40,103],[.64,29,77],[.16,12,77]]){
      c.globalAlpha=a;c.lineWidth=w;
      if(w===12)c.strokeStyle='#f6fbff';
      c.beginPath();c.moveTo(0,0);c.lineTo(end,0);c.stroke()
    }
    c.restore()
  }));
  const snowTint=[.804,.91,1,1],dustTint=[.843,.933,1,1],iceColor=[.847,.941,1,1],airColor=[.588,.824,1,1];
  const lineTints=[snowTint,dustTint].map(col=>{
    const c=document.createElement('canvas');c.width=96;c.height=12;
    const g=c.getContext('2d'),gr=g.createLinearGradient(0,0,96,0);
    gr.addColorStop(0,'rgba(160,205,255,0)');gr.addColorStop(1,'rgb('+col.slice(0,3).map(x=>Math.round(255*x)).join(',')+')');
    g.fillStyle=gr;g.fillRect(0,1,96,10);return c
  });
  function tailLine(x,y,X,Y,w,a,dusty){
    if(gpu)gpu.segment(x,y,X,Y,w,dusty?dustTint:snowTint,a,3,1);
    else{
      const dx=X-x,dy=Y-y,len=Math.sqrt(dx*dx+dy*dy);
      if(len<.1)return;
      ctx.save();ctx.globalAlpha=a;
      ctx.setTransform(DPR*dx/len,DPR*dy/len,-DPR*dy/len,DPR*dx/len,x*DPR,y*DPR);
      ctx.drawImage(lineTints[dusty?1:0],0,-w*.6,len,w*1.2);ctx.restore();
    }
  }
  // 背景固定按视口生成。帧率调节只改动态层，不再触发星鲸重绘或重置粒子。
  let physicalDpr=1, desiredDpr=1, job=null, skyReady=false, skyVersion=0;
  let gpu=null, ctx=null, PathType=Path2D, backup=null;
  function initRenderer(){
    const probe=document.createElement('canvas');
    try{ gpu=initBatch(probe) }catch(e){ console.warn('WebGL2 unavailable',e);gpu=null }
    if(gpu){
      for(const a of canvas.attributes)probe.setAttribute(a.name,a.value);
      canvas.replaceWith(probe);canvas=probe;
      ctx=gpu;PathType=Segments;
      canvas.dataset.renderer='webgl2';
      canvas.addEventListener('webglcontextlost',e=>{
        e.preventDefault();
        if(!gpu)return;
        backup=document.createElement('canvas');backup.className='backup';
        backup.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none';
        canvas.after(backup);
        ctx=backup.getContext('2d',{alpha:false});gpu=null;PathType=Path2D;
        canvas.dataset.renderer='2d';
        setResolution(Math.min(DPR,1.15));
      });
      canvas.addEventListener('webglcontextrestored',()=>{
        try{
          const next=initBatch(canvas);
          if(!next)return;
          next.background(backdrop,false);next.constellation(piscesSprite);
          ctx=gpu=next;PathType=Segments;
          if(backup)backup.remove();backup=null;
          canvas.dataset.renderer='webgl2';setResolution(desiredDpr);
        }catch(e){console.warn('Keeping 2D rendering',e)}
      });
    }else{
      ctx=canvas.getContext('2d',{alpha:false});canvas.dataset.renderer='2d'
    }
  }
  function setResolution(ratio){
    DPR=ratio;
    const target=backup||canvas;
    const w=Math.max(1,Math.round(W*DPR)),h=Math.max(1,Math.round(H*DPR));
    if(target.width!==w)target.width=w;
    if(target.height!==h)target.height=h;
    if(!gpu)ctx.setTransform(DPR,0,0,DPR,0,0);
    slow=fast=0;sampleFrames=0;elapsed=0;
  }
  function buildSky(){
    const ver=++skyVersion;
    if(job)job.stop();
    // 页面可立即操作，后台完成像素噪声和数万颗星的绘制。
    if(!skyReady){
      buildBackdrop(false);
      if(gpu)gpu.background(backdrop,false);
    }
    function direct(){
      if(ver!==skyVersion)return;
      const liveDpr=DPR;DPR=physicalDpr;
      try{buildBackdrop(true)}finally{DPR=liveDpr}
      if(gpu)gpu.background(backdrop,true);
      skyReady=true;
    }
    if(typeof OffscreenCanvas==='undefined'||typeof Worker==='undefined'){direct();return}
    let worker,url,timer;
    function stop(){
      if(worker)worker.terminate();
      if(url)URL.revokeObjectURL(url);
      clearTimeout(timer);
      if(job&&job.stop===stop)job=null;
    }
    try{
      const script=[
        "'use strict'; const TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));",
        "const document={createElement:()=>new OffscreenCanvas(1,1)},backdrop=document.createElement();",
        "let W,H,DPR,sprites,flareSprite;",
        makeSprite.toString(),makeFlare.toString(),deposit.toString(),buildBackdrop.toString(),
        "onmessage=e=>{const m=e.data;W=m.w;H=m.h;DPR=m.d; sprites=m.p.map(p=>makeSprite(p.h,p.s));flareSprite=makeFlare();buildBackdrop(true);const b=backdrop.transferToImageBitmap();postMessage(b,[b]);}"
      ].join('\n');
      url=URL.createObjectURL(new Blob([script],{type:'text/javascript'}));
      worker=new Worker(url);job={stop};
      worker.onerror=e=>{e.preventDefault();stop();direct()};
      worker.onmessage=e=>{
        stop();const bmp=e.data;
        if(ver!==skyVersion){bmp.close();return}
        backdrop.width=bmp.width;backdrop.height=bmp.height;
        backdrop.getContext('2d').drawImage(bmp,0,0);bmp.close();
        if(gpu)gpu.background(backdrop,true);
        skyReady=true;
      };
      worker.postMessage({w:W,h:H,d:physicalDpr,p:PALETTE});
      timer=setTimeout(()=>{stop();direct()},12000);
    }catch(e){stop();direct()}
  }
  let slow=0,fast=0,sampleFrames=0,elapsed=0;
  function tune(dt){
    if(dt<=0||dt>.25||!skyReady||document.hidden)return;
    elapsed+=dt;sampleFrames++;
    if(elapsed<1)return;
    const ms=1000*elapsed/sampleFrames;
    slow=ms>21?slow+1:0;
    fast=ms<17.55?fast+1:0;
    elapsed=sampleFrames=0;
    const ceiling=gpu?desiredDpr:Math.min(desiredDpr,1.5);
    const floor=Math.min(ceiling,Math.max(.70,Math.min(1.15,ceiling*.63)));
    if(slow>=2&&DPR>floor+.01)setResolution(Math.max(floor,DPR*.84));
    else if(fast>=6&&DPR<ceiling-.01)setResolution(Math.min(ceiling,DPR*1.12));
  }
  function resize(){
    const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight;
    const device=Math.min(2.5,window.devicePixelRatio||1);
    const ratio=Math.min(device,Math.sqrt(6100000/(w*h)),4096/Math.max(w,h));
    if(w===W&&h===H&&Math.abs(physicalDpr-ratio)<.001)return;
    const oldW=W,oldH=H;
    W=w;H=h;desiredDpr=physicalDpr=ratio;
    setResolution(ratio);
    buildSky();
    buildPisces();if(gpu)gpu.constellation(piscesSprite);
    if(!oldW||!oldH){
      buildGalaxy();buildSnow();buildDust();
    }else{
      for(const pool of [galaxy,snow,dust,wakePuffs,ribbons,meteors]){
        for(const p of pool){p.x*=W/oldW;p.y*=H/oldH}
      }
    }
    if(!gpu)setResolution(Math.min(1.5,ratio));
    updateTeleParts();
  }

  // 同一根枝上的针叶使用相同局部坐标，随枝梢一起转动。用独立随机序列避免打乱星图。
  let boughData=[];
  let fibreSeed=3476152;
  function fibreRand(){fibreSeed=(Math.imul(fibreSeed,1664525)+1013904223)>>>0;return fibreSeed/4294967296}
  function branch(a,r,h,rise,droop){
    const rnd=fibreRand;
    const bend=(rnd()-.5)*.26,drift=(rnd()-.5)*.038;
    const pos=(u,side=0,up=0)=>{
      const theta=a+bend*(u-.36);
      const y=h+rise*Math.pow(Math.max(0,1-u),1.4)-droop*u*u+drift*u+up;
      return [Math.cos(theta)*r*u-Math.sin(theta)*side,y,Math.sin(theta)*r*u+Math.cos(theta)*side];
    };
    const seg=(a,b,width,light,tint)=>boughData.push(...a,width,...b,light,tint,rnd()*6.283,rnd(),rnd());
    const n=6+Math.floor(14*r),wide=.056+.091*r;
    for(let i=0;i<n;i++){
      const u=.065+.935*i/n,base=pos(u);
      seg(base,pos(u+.94/n),1.65-.60*u,.62+.22*u,.14+rnd()*.34);
      for(let side of [-1,1]){
        const spread=side*wide*(.52+.6*rnd())*Math.pow(1-u,.56);
        const advance=(.14+.11*rnd())*(1-.7*u);
        const lift=(rnd()-.55)*.048;
        const end=pos(u+advance,spread,lift);
        seg(base,end,.64+rnd()*.52,.38+rnd()*.40,rnd()*.68);
        for(let j=0;j<5;j++){
          const v=(j+.24+rnd()*.48)*.2;
          const t=u+v*advance;
          const len=(.018+.036*rnd())*(.67+.48*r);
          const from=pos(t,v*spread,v*lift);
          const to=pos(t+len/(.34+r),v*spread+len*side*(rnd()*1.48-.35),v*lift+len*(rnd()*1.22-.32));
          seg(from,to,.48+rnd()*.66,.27+.7*rnd(),rnd());
        }
      }
    }
  }
  function bindNeedles(gl,compile,program){
    const leaf=gl.createProgram();
    compile(gl.VERTEX_SHADER,`#version 300 es
    precision highp float;
    layout(location=0) in vec4 root;
    layout(location=1) in vec4 tip;
    layout(location=2) in vec4 detail;
    uniform vec4 rot,cam,params,light;
    uniform vec2 view;
    out vec2 coord;
    flat out vec3 tint;
    flat out float width;
    flat out float pixel;
    vec3 turn(vec3 v){
      float z=-v.x*rot.y+v.z*rot.x;
      return vec3(v.x*rot.x+v.z*rot.y,v.y*rot.z-z*rot.w,v.y*rot.w+z*rot.z);
    }
    vec2 screen(vec3 v){return cam.xy+cam.z*vec2(v.x,-v.y)*5.2/(5.2-v.z);}
    void main(){
      pixel=cam.w;
      vec3 mid=(root.xyz+tip.xyz)*.5;
      float height=clamp(.5+.50*mid.y,0.,1.);
      float rad=max(.035,.78*pow(1.-height,.94));
      float ratio=length(mid.xz)/rad;
      vec3 v=turn(mid);
      float z=(-mid.x*rot.y+mid.z*rot.x)/rad;
      float nearSide=smoothstep(-.66,.62,z);
      float occ=mix(.12,1.,smoothstep(-.82,.26,z))*mix(.40,1.,smoothstep(.04,.73,ratio));
      float ndl=max(0.,dot(normalize(vec3(v.x,.55*rad,z*rad)),vec3(-.48,.6,.64)));
      float rim=smoothstep(.64,1.,ratio)*(1.-smoothstep(.16,.8,abs(z)));
      float front=params.y;
      float gate=mix(1.-smoothstep(.025,.235,params.x),1.-smoothstep(front-.07,front+.12,height),light.w);
      float sweep=exp(-pow(abs(height-front)*16.,2.))*light.w;
      vec2 a=screen(turn(root.xyz)),b=screen(turn(tip.xyz));
      vec2 wind=light.y*vec2(sin(params.z*3.2+mid.y*6.),cos(params.z*2.5+mid.y*7.))*ratio;
      a+=wind;b+=wind;
      vec2 delta=b-a;
      float L=length(delta);
      vec2 along=delta/max(L,.001);
      width=root.w*clamp(cam.z/336.,.54,1.48)*(.70+.43*nearSide);
      vec2 uv=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));
      coord=vec2(uv.x,(uv.y-.5)*(width*1.27+2.*pixel));
      vec2 p=mix(a,b,uv.x)+vec2(-along.y,along.x)*coord.y;
      gl_Position=vec4((p/view-.5)*vec2(2.,-2.),0.,1.);
      float fresnel=.36+.74*ndl+.58*rim+.25*height;
      vec3 cool=mix(vec3(.21,.38,.98),vec3(.19,.77,1.),clamp(.52+.60*height-.41*detail.x-.24*v.x,0.,1.));
      cool=mix(cool,vec3(.54,.39,1.),smoothstep(.45,.98,detail.x)*.64);
      cool=mix(cool,vec3(.78,.96,1.),.45*rim+.17*nearSide+.4*sweep);
      float beam=pow(.5+.5*sin(detail.y+params.z*(.86+detail.z*2.)),5.);
      tint=cool*tip.w*gate*occ*fresnel*(.76+.52*beam+.27*light.x+1.05*sweep)*params.w;
    }`,leaf);
    compile(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    in vec2 coord;
    flat in vec3 tint;
    flat in float width;
    flat in float pixel;
    out vec4 result;
    void main(){
      float w=width*(1.08-.70*coord.x);
      float m=clamp((.5*w-abs(coord.y))/pixel+.5,0.,1.)*min(1.,w/pixel);
      result=vec4(tint*(m*(.76+.44*coord.x)),0.);
    }`,leaf);
    gl.linkProgram(leaf);
    if(!gl.getProgramParameter(leaf,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(leaf));
    const u={};for(const k of ['rot','cam','params','light','view'])u[k]=gl.getUniformLocation(leaf,k);
    const vao=gl.createVertexArray(),vbo=gl.createBuffer();
    gl.bindVertexArray(vao);
    const old=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
    gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
    for(let i=0;i<3;i++){
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,48,i*16);
      gl.vertexAttribDivisor(i,1)
    }
    gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,old);
    let count=0;
    return function(t,disp,S,cx,cy,c,s,a,b,wave){
      gpu.flush();gl.useProgram(leaf);gl.bindVertexArray(vao);
      if(!count){
        gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
        gl.bufferData(gl.ARRAY_BUFFER,boughData,gl.STATIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER,old);count=boughData.length/12;
      }
      gl.uniform2f(u.view,W,H);
      gl.uniform4f(u.rot,c,s,a,b);
      gl.uniform4f(u.cam,cx,cy,S,1/DPR);
      gl.uniform4f(u.params,disp,wave,t,.735);
      gl.uniform4f(u.light,musicPulse,storm*1.5,0,tideMix);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count);
      gl.bindVertexArray(null);gl.useProgram(program);
    }
  }
  // 星潮只在聚散期间经过树冠，让光沿真实的投影轮廓穿过前后两侧。
  function tideBand(w,S,cx,cy,cosY,sinY,cosX,sinX,t){
    const v=tideMix*smooth(-.07,.09,w)*(1-smooth(.90,1.09,w));
    if(v<.008)return;
    const r=.072+.87*Math.pow(clamp(1-w,0,1),.92);
    let prev=null;
    for(let i=0;i<=128;i++){
      const a=i*TAU/128,r0=r*(1+.025*Math.sin(3*a+t*1.25));
      const y=2*w-1+.024*Math.sin(2*a+2.6*t)+.009*Math.sin(5*a+3.1*t);
      const p=project(r0*Math.cos(a),y,r0*Math.sin(a),cosY,sinY,cosX,sinX,S,cx,cy);
      const f=smooth(-.66,.66,Math.sin(a-rot.y));
      const k=v*(.12+.88*f),wavelet=.5+.5*Math.cos(a*4-t*3.8);
      if(prev){
        ctx.globalAlpha=k*(.38+.53*wavelet);ctx.strokeStyle=wavelet>.53?'#b5f8ff':'#78a8ff';
        ctx.lineWidth=Math.max(.94,.0052*S);ctx.beginPath();
        ctx.moveTo(prev.sx,prev.sy);ctx.lineTo(p.sx,p.sy);ctx.stroke();
      }
      if(i%2===0){
        const d=S*p.persp*(.061+.087*wavelet);
        ctx.globalAlpha=k*(.21+.38*wavelet);
        ctx.drawImage(sprites[i%6?3:8],p.sx-d,p.sy-.49*d,d*2,.98*d);
        ctx.globalAlpha=k*(.27+.31*wavelet);
        ctx.drawImage(flareSprite,p.sx-d*1.44,p.sy-d*.078,d*2.88,d*.156);
        if(i%10===0){ctx.globalAlpha=k*.82;ctx.drawImage(glint,p.sx-.62*d,p.sy-.62*d,1.24*d,1.24*d)}
      }
      prev=p;
    }
    ctx.globalAlpha=1;
  }
  // 从树身中轴投影出柔和的遮光区域，控制银河穿透；星环及光束仍保留通透感。
  function canopy(t,disp,S,cx,cy,c,s,a,b,wave){
    if(disp>.985)return;
    const opacity=1-smooth(.08,.64,disp);
    if(!gpu){
      if(opacity<.01)return;
      ctx.save();ctx.globalCompositeOperation='source-over';
      for(let i=0;i<11;i++){
        const f=i/11,y=-.91+f*1.87,p=project(0,y,0,c,s,a,b,S,cx,cy);
        const r=(1-f)*.98*S;
        ctx.globalAlpha=.47*opacity;
        ctx.drawImage(shadeMist,p.sx-r,p.sy-.52*r,2*r,r*1.04);
      }
      ctx.globalCompositeOperation='lighter';
      ctx.strokeStyle='#72bcff';ctx.lineWidth=.84;
      for(let i=0;i<boughData.length;i+=12*13){
        const v=project(boughData[i],boughData[i+1],boughData[i+2],c,s,a,b,S,cx,cy);
        const w=project(boughData[i+4],boughData[i+5],boughData[i+6],c,s,a,b,S,cx,cy);
        ctx.globalAlpha=opacity*(v.z<0?.08:.32);
        ctx.beginPath();ctx.moveTo(v.sx,v.sy);ctx.lineTo(w.sx,w.sy);ctx.stroke();
      }
      ctx.restore();return
    }
    for(let i=0;i<16;i++){
      const f=i/16,y=-.92+f*1.93;
      const p=project(0,y,0,c,s,a,b,S,cx,cy);
      const r=(1-f)*1.08*S*p.persp;
      const depth=.4+Math.abs(b)*.6;
      const v=1-smooth(wave-.10,wave+.16,f);
      gpu.veil(p.sx,p.sy,r,r*depth+.083*S,(opacity+(v-opacity)*tideMix)*.39);
    }
    if(disp<.24||tideMix>.001)gpu.needles(t,disp,S,cx,cy,c,s,a,b,wave);
  }
  const shadeMist=makeTile(128,(c,n)=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#020822');g.addColorStop(1,'rgba(2,8,27,0)');c.fillStyle=g;c.fillRect(0,0,n,n)
  });


  for(const tex of ornTextures)tex.orb=true;
  initRenderer();

  // 移动端地址栏收放、横竖屏切换会连续触发 resize，做防抖避免反复重建
  let resizeTimer = 0;
  function scheduleResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 140);
  }
  window.addEventListener('resize', scheduleResize);
  window.addEventListener('orientationchange', scheduleResize);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', scheduleResize);

  // ---------- 交互：拖动旋转 / 惯性甩动 / 滚轮与双指缩放 ----------
  // dis / disT：消散进度（0 = 圣诞树，1 = 散入银河）；默认就是散开的银河星尘状态
  const rot = { y: 0.45, x: 0.10, xt: 0.10, vy: 0.22, dis: 1, disT: 1, dragging: false };
  const AUTO_SPIN = 0.19;

  // ---------- Silent ⇄ Dynamic 模式：暴风雪 + 圣诞树凝聚立起 ----------
  let dynamicMode = false, modeMove=null;
  let storm = 0, stormT = 0;                  // 0 = 平静，1 = 最大暴风雪（平滑过渡）
  let bstorm = 0;                             // 实际吹雪力度：Dynamic 默认约 0.6（中等）；最大档放大到约 1.65 倍
  let windG = 0;                              // 当前阵风强度（-1 ~ 1），由雪花更新每帧写入
  const BGM_BPM = 104;                        // 104 BPM
  let musicPulse = 0;                         // 0~1 节拍脉冲：踩在拍点上，给光影和粒子做呼吸
  let ringRot = 0;                            // 全息星图环的旋转角
  const teleEl = document.querySelector('.tele');
  const teleStorm = document.getElementById('teleStorm');
  const teleParts = document.getElementById('teleParts');
  let teleLvl = -1;
  const l1El = document.querySelector('.poster .l1');

  // ---------- 右侧暴风雪滑杆（连续控制 storm 目标；独立于音乐节拍） ----------
  let stormLevel = 0.55;                       // Dynamic 默认 = 中等（LVL 4/7）；1 = 最大暴风雪（更狂）
  const blizzardEl = document.getElementById('blizzard');
  const blizzardTrack = document.getElementById('blizzardTrack');
  const blizzardFill = document.getElementById('blizzardFill');
  const blizzardThumb = document.getElementById('blizzardThumb');
  const blizzardVal = document.getElementById('blizzardVal');
  const blizzardTicks = document.getElementById('blizzardTicks');
  let blizzardDrag = false;
  // TREE FX：星潮 / 光束 / 量子涟漪 / 星尘涡旋 是同级的独立复选框；NONE = 无效果（不播切换动画和过渡光效，瞬时切换）
  const fxBoxes = {
    beams: document.getElementById('fxBeams'),
    tide: document.getElementById('fxTide'),
    ripple: document.getElementById('fxRipple'),
    swirl: document.getElementById('fxSwirl'),
    none: document.getElementById('fxNone'),
  };
  const fx = { beams: true, ripple: true, swirl: true };
  let morphFxEnabled=true,tideMix=1,orbitMix=0;
  const replay=document.getElementById('replay');
  let replayMove=null;
  function stopReplay(){
    if(replayMove){replayMove=null;replay.classList.remove('playing')}
  }
  replay.addEventListener('click',()=>{
    const from=rot.dis;
    if(!dynamicMode)setMode(true);
    stopReplay();
    modeMove=null;
    if(!morphFxEnabled){rot.disT=rot.dis=0;waterfall.relight();return}
    replayMove={start:performance.now(),from,out:from>.975?0:1250*(1-from)**.55};
    rot.disT=from>.975?0:1;replay.classList.add('playing');
  });
  for(const ev of ['wheel','pointerdown','touchstart'])canvas.addEventListener(ev,stopReplay,{passive:true});
  replay.addEventListener('pointerdown',e=>e.stopPropagation());
  function syncMorphFx() {
    if (fxBoxes.none && fxBoxes.none.checked) {
      fx.tide = fx.beams = fx.ripple = fx.swirl = false;
    } else {
      fx.tide=fxBoxes.tide.checked;
      fx.beams = !!(fxBoxes.beams && fxBoxes.beams.checked);
      fx.ripple = !!(fxBoxes.ripple && fxBoxes.ripple.checked);
      fx.swirl = !!(fxBoxes.swirl && fxBoxes.swirl.checked);
    }
    morphFxEnabled = fx.tide || fx.beams || fx.ripple || fx.swirl;
    if (!morphFxEnabled) { stopReplay();modeMove = null; rot.dis = rot.disT; }
  }
  function onFxEffectChange() {
    const any = !!(fxBoxes.tide.checked || fxBoxes.beams.checked || fxBoxes.ripple.checked || fxBoxes.swirl.checked);
    if (fxBoxes.none) fxBoxes.none.checked = !any;
    syncMorphFx();
  }
  function onFxNoneChange() {
    if (fxBoxes.none.checked) {
      fxBoxes.tide.checked=fxBoxes.beams.checked = fxBoxes.ripple.checked = fxBoxes.swirl.checked = false;
    } else if (!fxBoxes.tide.checked && !fxBoxes.beams.checked && !fxBoxes.ripple.checked && !fxBoxes.swirl.checked) {
      fxBoxes.tide.checked=fxBoxes.beams.checked=true;
    }
    syncMorphFx();
  }
  fxBoxes.tide.addEventListener('change',onFxEffectChange);
  if (fxBoxes.beams) fxBoxes.beams.addEventListener('change', onFxEffectChange);
  if (fxBoxes.ripple) fxBoxes.ripple.addEventListener('change', onFxEffectChange);
  if (fxBoxes.swirl) fxBoxes.swirl.addEventListener('change', onFxEffectChange);
  if (fxBoxes.none) fxBoxes.none.addEventListener('change', onFxNoneChange);
  syncMorphFx();
  if (blizzardTicks) {
    for (let i = 0; i < 8; i++) {
      const tick = document.createElement('i');
      tick.style.bottom = (i / 7 * 100) + '%';
      blizzardTicks.appendChild(tick);
    }
  }
  function updateBlizzardUI() {
    if (!blizzardTrack) return;
    const shown = dynamicMode ? stormLevel : 0;
    const lvl = Math.round(shown * 7);
    blizzardThumb.style.bottom = (shown * 100) + '%';
    blizzardEl.style.setProperty('--level',(shown*100)+'%');
    blizzardFill.style.height = (shown * 100) + '%';
    blizzardVal.textContent = T ? T.t('blizzard.level', { n: lvl }) : 'LVL ' + lvl;
    blizzardTrack.setAttribute('aria-valuenow', String(lvl));
    blizzardTrack.setAttribute('aria-valuetext', T ? T.t('blizzard.aria', { n: lvl }) : 'Blizzard ' + lvl + ' / 7');
    if (blizzardEl) blizzardEl.classList.toggle('active', lvl > 0);
  }
  function setBlizzard(v) {
    stormLevel = clamp(v, 0, 1);
    if (!dynamicMode && stormLevel > 0.02) setMode(true);
    else if (dynamicMode) stormT = stormLevel;
    updateBlizzardUI();
  }
  function blizzardValueAt(clientX) {
    if (!blizzardTrack) return 0;
    const r = blizzardTrack.getBoundingClientRect();
    return clamp((clientX - r.left) / Math.max(1, r.width), 0, 1);
  }
  if (blizzardTrack) {
    blizzardTrack.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      blizzardDrag = true;
      blizzardTrack.classList.add('dragging');
      try { blizzardTrack.focus({ preventScroll: true }); } catch (err) {}
      try { blizzardTrack.setPointerCapture(e.pointerId); } catch (err) {}
      setBlizzard(blizzardValueAt(e.clientX));
    });
    blizzardTrack.addEventListener('pointermove', (e) => {
      if (!blizzardDrag) return;
      e.preventDefault();
      setBlizzard(blizzardValueAt(e.clientX));
    });
    const endBlizzardDrag = (e) => {
      if (!blizzardDrag) return;
      blizzardDrag = false;
      blizzardTrack.classList.remove('dragging');
      if (e && e.pointerId !== undefined && blizzardTrack.releasePointerCapture) {
        try { blizzardTrack.releasePointerCapture(e.pointerId); } catch (err) {}
      }
    };
    blizzardTrack.addEventListener('pointerup', endBlizzardDrag);
    blizzardTrack.addEventListener('pointercancel', endBlizzardDrag);
    blizzardTrack.addEventListener('lostpointercapture', () => {
      blizzardDrag = false;
      blizzardTrack.classList.remove('dragging');
    });
    blizzardTrack.addEventListener('keydown', (e) => {
      let d = 0;
      if (e.key === 'ArrowUp' || e.key === 'ArrowRight') d = 1;
      else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') d = -1;
      else if (e.key === 'PageUp') d = 2;
      else if (e.key === 'PageDown') d = -2;
      else if (e.key === 'Home') { e.preventDefault(); setBlizzard(0); return; }
      else if (e.key === 'End') { e.preventDefault(); setBlizzard(1); return; }
      if (!d) return;
      e.preventDefault();
      setBlizzard((dynamicMode ? stormLevel : 0) + d / 7);
    });
  }

  function setMode(dynamic) {
    stopReplay();
    dynamicMode = dynamic;
    stormT = dynamic ? stormLevel : 0;
      if (T) l1El.textContent = T.t(dynamic ? 'title.dynamic' : 'title.silent'); else l1El.textContent = dynamic ? 'Dynamic' : 'Silent';
    l1El.setAttribute('aria-pressed', dynamic ? 'true' : 'false');
    document.body.classList.toggle('dynamic', dynamic);
    l1El.classList.remove('glitch');          // 切换瞬间的标题故障闪烁
    void l1El.offsetWidth;
    l1El.classList.add('glitch');
    if(dynamic){
      rot.disT=0;
      if(morphFxEnabled){ if(!film) modeMove={time:performance.now(),from:rot.dis}; }   // 树的形状立起来：粒子凝聚成树
      else { modeMove=null; rot.dis=0; }                                               // 勾掉切换动画：瞬间成树
    }
    updateBlizzardUI();
  }
  l1El.addEventListener('click', () => setMode(!dynamicMode));
  l1El.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setMode(!dynamicMode);
    }
  });
  const pointers = new Map();
  let lastX = 0, lastY = 0, lastMoveT = 0, pinchDist = 0, midX = 0, midY = 0;

  function pointerPairDist() {
    const it = pointers.values();
    const a = it.next().value, b = it.next().value;
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  function pointerPairMid() {
    const it = pointers.values();
    const a = it.next().value, b = it.next().value;
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }

  canvas.addEventListener('pointerdown', (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture(e.pointerId);
    if (pointers.size === 1) {
      rot.dragging = true;
      lastX = e.clientX; lastY = e.clientY;
      lastMoveT = performance.now();
      rot.vy = 0;
      canvas.classList.add('dragging');
    } else if (pointers.size === 2) {
      rot.dragging = false;
      canvas.classList.remove('dragging');
      pinchDist = pointerPairDist();
      const m = pointerPairMid();
      midX = m.x; midY = m.y;
      par.touch = true;
      par.hold = true;
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX; p.y = e.clientY;

    if (pointers.size >= 2) {
      const d = pointerPairDist();
      if (pinchDist > 0 && d > 0) rot.disT = clamp(rot.disT + Math.log(d / pinchDist) * 0.9, 0, 1);
      pinchDist = d;
      // 双指整体平移 → 星空视差（捏合聚散不受影响，两种效果叠加）
      const m = pointerPairMid();
      par.tx = clamp(par.tx + (m.x - midX) * 0.006, -1, 1);
      par.ty = clamp(par.ty + (m.y - midY) * 0.006, -1, 1);
      midX = m.x; midY = m.y;
      return;
    }
    if (!rot.dragging) return;

    // 合并高回报率指针的中间采样，快速拖动时轨迹更连贯
    const coalesced = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : null;
    const evs = coalesced && coalesced.length ? coalesced : [e];
    let dx = 0, dy = 0;
    for (const ev of evs) {
      dx += ev.clientX - lastX;
      dy += ev.clientY - lastY;
      lastX = ev.clientX; lastY = ev.clientY;
    }
    const now = performance.now();
    const dt = Math.max((now - lastMoveT) / 1000, 0.008);
    lastMoveT = now;

    rot.y += dx * 0.0065;
    rot.xt = clamp(rot.xt + dy * 0.004, -0.28, 0.55);
    const instVel = clamp((dx * 0.0065) / dt, -3.6, 3.6);
    rot.vy = rot.vy * 0.6 + instVel * 0.4;
  });

  const endPointer = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    if (pointers.size < 2) par.hold = false;      // 双指松开：视差开始回正
    if (pointers.size === 1) {
      // 双指变单指：以剩下那根手指为新的拖动起点
      const rest = pointers.values().next().value;
      rot.dragging = true;
      lastX = rest.x; lastY = rest.y;
      lastMoveT = performance.now();
      rot.vy = 0;
      canvas.classList.add('dragging');
      pinchDist = 0;
    } else if (pointers.size === 0) {
      // 停住再松手就不产生甩动
      if (rot.dragging && performance.now() - lastMoveT > 90) rot.vy = 0;
      rot.dragging = false;
      canvas.classList.remove('dragging');
      pinchDist = 0;
    }
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // 滚轮向上（放大）= 粒子散入银河；滚轮向下（缩小）= 凝聚回圣诞树
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    rot.disT = clamp(rot.disT - e.deltaY * 0.0012, 0, 1);
  }, { passive: false });

  // 老版本移动浏览器（如 iOS 12 Safari）没有 Pointer Events：用 Touch Events 兜底
  if (!window.PointerEvent) {
    let tx = 0, ty = 0, tMoveT = 0, pinch0 = 0, tMidX = 0, tMidY = 0;
    const touchDist = (e) => Math.hypot(
      e.touches[0].clientX - e.touches[1].clientX,
      e.touches[0].clientY - e.touches[1].clientY
    );
    const touchMid = (e) => ({
      x: (e.touches[0].clientX + e.touches[1].clientX) / 2,
      y: (e.touches[0].clientY + e.touches[1].clientY) / 2,
    });
    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (e.touches.length === 1) {
        rot.dragging = true;
        tx = e.touches[0].clientX; ty = e.touches[0].clientY;
        tMoveT = performance.now(); rot.vy = 0;
        canvas.classList.add('dragging');
      } else if (e.touches.length === 2) {
        rot.dragging = false;
        canvas.classList.remove('dragging');
        pinch0 = touchDist(e);
        const m = touchMid(e);
        tMidX = m.x; tMidY = m.y;
        par.touch = true;
        par.hold = true;
      }
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      if (e.touches.length >= 2) {
        const d = touchDist(e);
        if (pinch0 > 0 && d > 0) rot.disT = clamp(rot.disT + Math.log(d / pinch0) * 0.9, 0, 1);
        pinch0 = d;
        const m = touchMid(e);
        par.tx = clamp(par.tx + (m.x - tMidX) * 0.006, -1, 1);
        par.ty = clamp(par.ty + (m.y - tMidY) * 0.006, -1, 1);
        tMidX = m.x; tMidY = m.y;
        return;
      }
      if (!rot.dragging) return;
      const t0 = e.touches[0];
      const now = performance.now();
      const dt = Math.max((now - tMoveT) / 1000, 0.008);
      const dx = t0.clientX - tx, dy = t0.clientY - ty;
      tx = t0.clientX; ty = t0.clientY; tMoveT = now;
      rot.y += dx * 0.0065;
      rot.xt = clamp(rot.xt + dy * 0.004, -0.28, 0.55);
      rot.vy = rot.vy * 0.6 + clamp((dx * 0.0065) / dt, -3.6, 3.6) * 0.4;
    }, { passive: false });

    const endTouch = (e) => {
      if (e.touches.length < 2) par.hold = false;   // 双指松开：视差开始回正
      if (e.touches.length === 0) {
        if (rot.dragging && performance.now() - tMoveT > 90) rot.vy = 0;
        rot.dragging = false;
        canvas.classList.remove('dragging');
        pinch0 = 0;
      } else if (e.touches.length === 1) {
        rot.dragging = true;
        tx = e.touches[0].clientX; ty = e.touches[0].clientY;
        tMoveT = performance.now(); rot.vy = 0;
        canvas.classList.add('dragging');
        pinch0 = 0;
      }
    };
    canvas.addEventListener('touchend', endTouch);
    canvas.addEventListener('touchcancel', endTouch);
  }

  // ---------- 主循环 ----------
  const CAM_D = 5.2;

  function project(x, y, z, cosY, sinY, cosX, sinX, S, cx, cy) {
    const x1 = x * cosY + z * sinY;
    const z1 = -x * sinY + z * cosY;
    const y2 = y * cosX - z1 * sinX;
    const z2 = y * sinX + z1 * cosX;
    const persp = CAM_D / (CAM_D - z2);
    return { sx: cx + x1 * persp * S, sy: cy - y2 * persp * S, z: z2, persp };
  }

    const impact=131.502;
  const ramp=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
  const smooth=(a,b,x)=>ramp((x-a)/(b-a));
  const near=1,camX=0,camY=0;
  function trail(front,t,fade,S,cx,cy,cosY,sinY,cosX,sinX){
    if(fade<.015)return;
    const reveal=fade;
    if(reveal<.001)return;
    // 螺旋穿过前后景。细丝和光粒在同一圆锥上投影。
    const spin=t*.215+.88*rot.y;
    let prevPoint=null;
    const n=440;
    for(let j=0;j<=n*reveal;j++){
      let u=j/n,a=spin+u*TAU*3.24,r=.94*Math.pow(1-u,.89)+.028;
      const x=r*Math.cos(a),z=r*Math.sin(a),y=-1.035+2.15*u+.044*Math.sin(a*2+t);
      const depth=-x*sinY+z*cosY, isFront=depth>=0;
      let p=project(x,y,z,cosY,sinY,cosX,sinX,S,cx,cy);
      if(isFront===front){
        const shade=(isFront?.95:.15)*fade*(.3+.7*smooth(0,.09,u))*smooth(1.01,.91,u);
        const head=Math.pow(.5+.5*Math.cos(42*u-t*2.6),7);
        const d=(.011+.014*head+.004*musicPulse)*S*p.persp;
        if(prevPoint&&j%4!==1){
          ctx.globalAlpha=shade*(.32+head*.43);ctx.strokeStyle=u>.43?'#ffdb92':'#9afaff';
          ctx.lineWidth=Math.max(.75,S*.002);ctx.beginPath();ctx.moveTo(prevPoint.sx,prevPoint.sy);ctx.lineTo(p.sx,p.sy);ctx.stroke()
        }
        if(j%2===0){
          ctx.globalAlpha=shade*(.5+.4*head);
          ctx.drawImage(sprites[u>.43?13:10],p.sx-d,p.sy-d,2*d,2*d)
        }
        if(j%21===0){
          ctx.globalAlpha=shade*.84;
          const l=S*.056*(.9+.46*musicPulse);
          ctx.drawImage(sprites[13],p.sx-l,p.sy-l,2*l,2*l);
          ctx.drawImage(glint,p.sx-l,p.sy-l,2*l,2*l)
        }
      }
      prevPoint=p
    }
    ctx.globalAlpha=1;
  }

  // 将树顶星瀑和底部能量环放在同一个三维坐标系中，随拖动一起投影。
  const waterfall=(()=>{
    let seed=769883;
    function rnd(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
    const sparks=Array.from({length:620},(_,i)=>{
      const a=TAU*rnd(),v=.19+Math.pow(rnd(),1.55)*1.86;
      return {a,v,delay:rnd()**2*.34, lift:(rnd()-.31)*.96, life:.67+rnd()*1.12,
        tint:i%9===0?13:i%4?1:4, w:.0021+.0069*rnd()**2,phase:TAU*rnd(),
        fan:.55+.62*rnd(), curl:(rnd()-.5)*1.3, offset:rnd()*.27, speed:.89+.24*rnd()};
    });
    let began=-100,ready=true,burst=0,follow=0,visibility=0,active=false;
    let crown=null,press=null;
    const beat=60/BGM_BPM,period=16*beat;
    let next=Infinity;
    function ignite(t){
      began=t;ready=false;next=t+period;
      if(music.on&&bgm.el&&!bgm.el.paused){
        const phase=(bgm.el.currentTime-impact)/beat;
        next=t+(Math.round(phase)+16-phase)*beat;
      }
    }
    // 只在轻点树顶时重播。移动手指、拖动或双指缩放时保持原有手势。
    canvas.addEventListener('pointerdown',e=>{
      press=null;
      if(!e.isPrimary||e.button!==0||!crown||rot.dis>.08||pointers.size>1)return;
      if(Math.hypot(e.clientX-crown.sx,e.clientY-crown.sy)<crown.hit)press=[e.pointerId,e.clientX,e.clientY,performance.now()];
    });
    canvas.addEventListener('pointercancel',()=>{press=null});
    canvas.addEventListener('pointermove',e=>{
      if(press&&Math.hypot(e.clientX-press[1],e.clientY-press[2])>8)press=null;
    });
    canvas.addEventListener('pointerup',e=>{
      if(press&&e.pointerId===press[0]&&performance.now()-press[3]<455&&rot.dis<.08)ignite(performance.now()/1000);
      press=null;
    });
    function tick(t,disp){
      visibility=1-smooth(.025,.48,disp);
      if(disp>.44){ready=true;began=-100;next=Infinity}
      if(disp<.065&&(ready||t>=next))ignite(t);
      burst=t-began;
      active=burst>=0&&burst<3.7;
      follow=active?Math.exp(-(((burst-.24)/.26)**2)):0;
      if(visibility<.01)crown=null;
    }
    const tone=['#86cbff','#9ba3ff','#ffdc98'];
    // 透视圆环的前后两半分层绘制，蓝色外缘向紫色渐变。
    function ring(front,t,S,cx,cy,cosY,sinY,cosX,sinX){
      if(visibility<.005)return;
      const pr=1.245*Math.min(1,.345*W/S),baseY=-TREE_H*.5+.013;
      const scale=Math.max(.53,S/570);
      const fade=visibility*(front?1:.74);
      const palette=ctx.createLinearGradient(cx-S*pr,cy,cx+S*pr,cy);
      palette.addColorStop(0,'#38cfff');palette.addColorStop(.41,'#508bff');
      palette.addColorStop(.68,'#757afa');palette.addColorStop(1,'#a46bff');
      ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
      function band(radius,pow,wide){
        if(pow<.004)return;
        const path=new PathType(),offset=front?0:Math.PI, N=80;
        for(let i=0;i<=N;i++){
          const a=offset+Math.PI*i/N;
          const point=project(radius*Math.cos(a),baseY,radius*Math.sin(a),1,0,cosX,sinX,S,cx,cy);
          if(i)path.lineTo(point.sx,point.sy);else path.moveTo(point.sx,point.sy);
        }
        ctx.strokeStyle=palette;
        for(const [w,a] of [[44,.035],[26,.065],[14,.12],[6,.23],[2.5,.79]]){
          ctx.globalAlpha=clamp(a*fade*pow,0,1);
          ctx.lineWidth=Math.max(.62,w*scale*wide);
          ctx.stroke(path)
        }
      }
      const hit=active?Math.exp(-(((burst-1.52)/.27)**2)):0;
      band(pr,.58+.11*Math.sin(t*1.44)+.17*musicPulse+.39*hit,1);
      if(active){
        const u=clamp((burst-1.08)/2.35,0,1);
        const edge=Math.min(1.63,.455*W/S);const r=.32+(edge-.32)*(1-Math.exp(-4.1*u));
        band(r,1.04*smooth(0,.13,u)*(1-smooth(.37,1,u)),1.17);
        band(r-.053,.48*smooth(.12,.26,u)*(1-smooth(.38,.83,u)),.45)
      }
      // 让几颗较亮的星点沿着星盘边缘掠过。
      for(let i=0;i<10;i++){
        const a=TAU*i/10+t*.26+.24*ringRot;
        if((Math.sin(a)>=0)!==front)continue;
        const p=project(pr*Math.cos(a),baseY,pr*Math.sin(a),1,0,cosX,sinX,S,cx,cy);
        const d=S*(.032+.015*Math.sin(t*2+i*5)+.027*hit)*p.persp;
        ctx.globalAlpha=fade*(.41+.21*musicPulse);
        ctx.drawImage(sprites[Math.cos(a)>.1?8:3],p.sx-d*2,p.sy-d*.66,4*d,d*1.32);
        ctx.globalAlpha=fade*.93;
        ctx.drawImage(sprites[0],p.sx-d*.4,p.sy-d*.4,.8*d,.8*d)
      }
      ctx.restore()
    }
    function fall(front,t,S,cx,cy,cosY,sinY,cosX,sinX){
      if(visibility<.005)return;
      const sc=project(0,STAR_Y,0,cosY,sinY,cosX,sinX,S,cx,cy);
      crown={sx:sc.sx,sy:sc.sy,hit:Math.max(24,S*.16)};
      ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
      const scale=Math.max(.56,S/555);
      const count=S<250?275:S<450?450:610;
      const strokes=Array.from({length:9},()=>new PathType());
      const depthFade=front?1:.46;
      function add(p,q,w,a){
        const x=Math.cos(p.a+q)*w,z=Math.sin(p.a+q)*w;
        return project(x,STAR_Y-a,z,cosY,sinY,cosX,sinX,S,cx,cy)
      }
      function point(p,v,u,alpha,weight){
        if(((v.z>(STAR_Y-weight)*sinX)!==front)||alpha<.03)return;
        const idx=(p.tint===13?6:p.tint===4?3:0)+Math.min(2,Math.floor(alpha*3));
        const path=strokes[idx];path.moveTo(u.sx,u.sy);path.lineTo(v.sx,v.sy);
        const d=S*p.w*v.persp*3.9;
        ctx.globalAlpha=clamp(visibility*depthFade*alpha,0,1);
        ctx.drawImage(sprites[p.tint],v.sx-d,v.sy-d,d*2,d*2);
      }
      // 爆开的星尘先受空气阻力减速，再按重力弯落。亮尾由前一时刻的位置决定。
      if(active&&burst<2.12){
        for(let i=0;i<count;i++){
          const p=sparks[i],s=burst-p.delay;
          if(s<=0||s>p.life)continue;
          const t0=Math.max(0,s-.061*Math.exp(-s*1.32));
          const radius=q=>p.v*(1-Math.exp(-2.25*q))*.45;
          const drop=q=>q*(.56*q-p.lift);
          const a=smooth(0,.064,s)*(1-smooth(.23,1,s/p.life))*(.82+.17*Math.sin(p.phase+s*13));
          point(p,add(p,.07*s,radius(s),drop(s)),add(p,.07*t0,radius(t0),drop(t0)),a,drop(s))
        }
      }
      // 扇形星瀑贴着树冠向下滑动，常态下留少量慢速星尘。
      for(let i=0;i<Math.round(count*.58);i++){
        const p=sparks[i];
        const steady=i<Math.round(count*.135);
        if(!steady&&!active)continue;
        const f=steady?((t/(3.1+p.life)+p.phase)%1):((burst-p.delay*.9-.08)/(1.22*p.speed));
        if(f<=0||f>=1)continue;
        const sample=q=>{
          const dist=Math.pow(q,1.51);
          const r=(.2*Math.sin(Math.PI*q)+.965*dist)*p.fan;
          const ang=p.curl*q+.23*Math.sin(3*q+p.phase)+.16*t;
          return add(p,ang,r,2.15*dist)
        };
        const brightness=smooth(0,.16,f)*(1-smooth(.83,1,f))*(steady?.28:.69)*(.81+.19*Math.sin(t*7+p.phase));
        point(p,sample(f),sample(Math.max(0,f-(steady?.012:.024))),brightness,2.15*Math.pow(f,1.51))
      }
      ctx.globalAlpha=1;
      for(let i=0;i<strokes.length;i++){
        ctx.strokeStyle=tone[Math.floor(i/3)];
        ctx.lineWidth=scale*(.94+(i%3)*.34);
        ctx.globalAlpha=visibility*depthFade*[.096,.32,.58][i%3];
        ctx.stroke(strokes[i])
      }
      if(front&&follow>.002){
        const d=S*1.18;
        ctx.globalAlpha=.42*follow*visibility;
        ctx.drawImage(sprites[2],sc.sx-d/2,sc.sy-d/2,d,d);
        ctx.globalAlpha=.56*follow*visibility;
        ctx.drawImage(flareSprite,sc.sx-d,sc.sy-d*.033,2*d,d*.066)
      }
      ctx.restore()
    }
    return {tick,ring,fall,relight:()=>ignite(performance.now()/1000)}
  })();

  let prev = performance.now();
  document.addEventListener('visibilitychange',()=>{prev=performance.now();elapsed=sampleFrames=slow=fast=0});
  let lastPoster="",lastHud=0,lastBeat="";

  // ---------- 圣诞树切换的附加过渡：柔和量子涟漪 + 量子星尘涡旋/柔光（与光束同级的独立效果） ----------
  // RIPPLES / SWIRL 各自独立；NONE 或全关时不播过渡光效。柔和低对比，和光束可叠加但互不覆盖。
  const QFX_HUES = [[148, 248, 234], [142, 212, 255], [186, 170, 255], [255, 176, 228], [255, 216, 178]];
  function drawMorphFx(t, warp, disp, S, cx, cy) {
    if (!morphFxEnabled || warp <= 0.025) return;
    const env = Math.pow(warp, 0.86);

    // 1) 柔光纱：包住树身的一团淡彩椭圆光雾，随过渡呼吸（归在 SWIRL 里）
    if (fx.swirl) {
      ctx.save();
      ctx.translate(cx, cy + S * 0.26);
      ctx.scale(S * 1.50, S * 1.62);
      ctx.globalAlpha=env;ctx.drawImage(auraMist,-1,-1,2,2);

      ctx.restore();
    }

    // 2) 柔和量子涟漪：从树底一圈圈扩散的淡彩椭圆光波，波前骑着细小量子点
    if (fx.ripple) {
      const baseY = cy + S * 0.93;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 3; k++) {
        const q = (t * 0.40 + k / 3) % 1;
        const rr = S * (0.52 + 1.62 * q);
        const alpha = env * Math.pow(Math.sin(Math.PI * q), 1.35) * 0.30;
        if (alpha < 0.012) continue;
        const col = QFX_HUES[k % QFX_HUES.length];
        // 宽而虚的柔光
        ctx.globalAlpha = alpha * 0.30;
        ctx.strokeStyle = `rgb(${col[0]}, ${col[1]}, ${col[2]})`;
        ctx.lineWidth = Math.max(2.5, S * 0.040);
        ctx.beginPath();
        ctx.ellipse(cx, baseY, rr, rr * 0.34, 0, 0, TAU);
        ctx.stroke();
        // 细亮波前
        ctx.globalAlpha = alpha * 0.85;
        ctx.lineWidth = Math.max(0.8, S * 0.0045);
        ctx.beginPath();
        ctx.ellipse(cx, baseY, rr, rr * 0.34, 0, 0, TAU);
        ctx.stroke();
        // 波前量子点：沿椭圆游走的小光点，忽明忽暗
        const DN = 30;
        for (let j = 0; j < DN; j++) {
          if ((j + k) % 3 === 0) continue;
          const ang = (j / DN) * TAU + t * 0.36 + k * 1.3;
          const px = cx + Math.cos(ang) * rr;
          const py = baseY + Math.sin(ang) * rr * 0.34;
          const tw = 0.5 + 0.5 * Math.sin(t * 2.4 + j * 1.73 + k * 1.1);
          const a = alpha * 0.80 * (0.35 + 0.65 * tw);
          if (a < 0.012) continue;
          ctx.globalAlpha = Math.min(0.8, a);
          ctx.fillStyle = `rgb(${Math.min(255, col[0] + 72)}, ${Math.min(255, col[1] + 40)}, ${Math.min(255, col[2] + 24)})`;
          const ds = Math.max(0.7, S * 0.0078 * (0.55 + 0.65 * tw));
          ctx.beginPath();
          ctx.arc(px, py, ds * 0.5, 0, TAU);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 3) 量子星尘涡旋：三股淡彩星尘绕着树身打旋，像量子的概率云在过渡里被搅动
    if (fx.swirl) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const N = 84;
      for (let i = 0; i < N; i++) {
        const arm = i % 3;
        const rr = 0.46 + 0.95 * ((i * 0.6180339 + arm * 0.31) % 1);
        const ang = arm * (TAU / 3) + rr * 2.45 - t * (0.86 + 0.30 * (i % 5) * 0.25) + Math.sin(t * 0.55 + i) * 0.30;
        const px = cx + Math.cos(ang) * rr * S * 1.26;
        const py = cy + S * 0.20 + Math.sin(ang) * rr * S * 0.60 + Math.sin(i * 1.7 + t * 1.1) * S * 0.045;
        const tw = 0.5 + 0.5 * Math.sin(t * (1.6 + (i % 4) * 0.22) + i * 2.1);
        const a = env * (0.18 + 0.40 * ((i * 0.37 + 0.13) % 1)) * (0.40 + 0.60 * tw);
        if (a < 0.015) continue;
        const col = QFX_HUES[(i + arm) % QFX_HUES.length];
        const ds = Math.max(0.8, S * 0.010 * (0.65 + 0.65 * tw));
        if (i % 12 === 0) {
          ctx.globalAlpha = Math.min(0.20, a * 0.55);
          ctx.drawImage(sprites[i % 6], px - ds * 5.5, py - ds * 5.5, ds * 11, ds * 11);
        }
        ctx.globalAlpha = Math.min(0.82, a * 1.05);
        ctx.fillStyle = `rgb(${Math.min(255, col[0] + 46)}, ${Math.min(255, col[1] + 32)}, ${Math.min(255, col[2] + 22)})`;
        ctx.beginPath();
        ctx.arc(px, py, ds * 0.52, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function frame(now) {
    const rawDt=(now-prev)/1000;
    const dt=clamp(rawDt,0,.05);
    prev=now;
    const t=now/1000;
    tune(rawDt);
    const nextTide=fx.tide?1:0;
    orbitMix+=((fx.swirl?1:0)-orbitMix)*(1-Math.exp(-7*dt));
    if(orbitMix<.001)orbitMix=0;
    tideMix+=(nextTide-tideMix)*(1-Math.exp(-7*dt));
    if(Math.abs(nextTide-tideMix)<.001)tideMix=nextTide;

    updateSnow(dt, t);
    updateMeteors(dt);
    updateRibbons(dt, t);

    // 视差平滑（鼠标设备实时跟随指针；触屏双指松开后缓慢回正）
    if (par.touch && !par.hold) {
      const dec = Math.exp(-1.8 * dt);
      par.tx *= dec;
      par.ty *= dec;
    }
    const parK = 1 - Math.exp(-3 * dt);
    par.x += (par.tx - par.x) * parK;
    par.y += (par.ty - par.y) * parK;
    const offX = par.x * 13, offY = par.y * 9;
    if(posterEl&&!film){
      const xy=(-par.x*7).toFixed(2)+'px '+(-par.y*5).toFixed(2)+'px';
      if(xy!==lastPoster){posterEl.style.translate=xy;lastPoster=xy}
    }

    // 旋转 / 俯仰 / 缩放全部做帧率无关的指数平滑，拖动与惯性更顺
    if (!rot.dragging) {
      rot.vy += (AUTO_SPIN - rot.vy) * (1 - Math.exp(-1.7 * dt));
      rot.y += rot.vy * dt;
    }
    rot.x += (rot.xt - rot.x) * (1 - Math.exp(-14 * dt));
    // 消散 / 凝聚的进度同样做慢速平滑，散开和收拢都是一口气完成的丝滑过程
    if(!film){
      if(!morphFxEnabled){modeMove=null;rot.dis=rot.disT}                              // 动画关闭：散开/收拢都瞬时到位
      else if(replayMove){
        const {start,from,out}=replayMove,elapsed=now-start;
        if(elapsed<out)rot.dis=from+(1-from)*ramp(elapsed/out);
        else{
          rot.disT=0;
          const f=clamp((elapsed-out-(out>0?125:0))/1700,0,1);
          rot.dis=1-ramp(f);
          if(f>=1)stopReplay();
        }
      }
      else if(modeMove && rot.disT===0){let k=clamp((now-modeMove.time)/1570,0,1);rot.dis=modeMove.from*(1-ramp(k));if(k>=1)modeMove=null}
      else {modeMove=null;rot.dis+=(rot.disT-rot.dis)*(1-Math.exp(-2.6*dt))}
    }
    // 风暴强度平滑过渡
    storm += (stormT - storm) * (1 - Math.exp(-2.2 * dt));
    // 0~0.5 线性（Dynamic 默认落在中等），0.5~1 段放大到约 1.65 倍：最大暴风雪更狂
    bstorm = storm <= 0.5 ? storm : 0.5 + (storm - 0.5) * 2.3;

    // 节拍脉冲：BGM 在播时对齐音频时钟（104 BPM），合成器兜底用 WebAudio 时钟，静音时为 0
    let beatT = 0;
    if (music.on) {
      const beat = 60 / BGM_BPM;
      if (bgm.el && !bgm.el.paused) {
        const ph = ((((bgm.el.currentTime-impact) % beat) + beat) % beat) / beat;
        beatT = Math.exp(-ph * 4.4) * 1.15;
      } else if (music.synthOn && music.ctx) {
        const ph = (((music.ctx.currentTime % beat) + beat) % beat) / beat;
        beatT = Math.exp(-ph * 4.4) * 0.85;
      }
    }
    musicPulse += (beatT - musicPulse) * (1 - Math.exp(-20 * dt));

    // 全息星图环旋转（风暴里越转越快）；遥测 HUD 更新（每帧只写一次 CSS 变量）
    ringRot += (0.08 + bstorm * 0.20 + 0.21 * musicPulse * bstorm) * dt;
    if (teleEl) {
      if(now-lastHud>=32){
        const beat=musicPulse.toFixed(2);
        if(beat!==lastBeat){teleEl.style.setProperty('--beat',beat);lastBeat=beat}
        lastHud=now
      }
      const lvl = Math.round(storm * 7);
      if (lvl !== teleLvl) {
        teleLvl = lvl;
        teleStorm.textContent = T ? T.t('blizzard.level', { n: lvl }) : 'LVL ' + lvl;
      }
    }

    // 视差始终使用 CSS 坐标。背景和动态层可以有各自的像素密度。
    if(gpu)gpu.start(offX,offY,now);
    else{
      ctx.setTransform(DPR,0,0,DPR,0,0);
      ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
      if(offX||offY){ctx.fillStyle='#010206';ctx.fillRect(0,0,W,H)}
      ctx.drawImage(backdrop,offX,offY,W,H);
    }
    ctx.globalCompositeOperation='lighter';

    // 跃迁光流强度：只在凝聚/散开的过渡中段最强，银河星尘被拉成放射状光梭
    const disp = rot.dis;                          // 0 = 圣诞树，1 = 完全散入银河
    const warp = morphFxEnabled ? Math.pow(Math.sin(Math.PI*clamp(disp,0,1)),.84) : 0;
    const gwcx = W / 2, gwcy = H / 2;
    if (fx.beams && warp > 0.04) {
      // 银河星尘被拉成的跃迁光梭：同一道虹彩横跨画面，和树粒子的彩虹光束呼应
      const wg = ctx.createLinearGradient(0, 0, W, H);
      wg.addColorStop(0.00, 'rgba(140, 250, 232, 1)');
      wg.addColorStop(0.20, 'rgba(128, 220, 255, 1)');
      wg.addColorStop(0.40, 'rgba(140, 188, 255, 1)');
      wg.addColorStop(0.60, 'rgba(176, 160, 255, 1)');
      wg.addColorStop(0.80, 'rgba(255, 162, 235, 1)');
      wg.addColorStop(1.00, 'rgba(255, 212, 150, 1)');
      ctx.strokeStyle = wg;
    }

    // 双鱼座星图（暗处理背景层）：沉在星空里，散开时略微浮现，聚树时淡出
    if (piscesSprite) {
      const vis = clamp((disp - 0.35) / 0.5, 0, 1);
      if (vis > 0.01) {
        const halo = clamp((disp - 0.45) / 0.55, 0, 1);
        const pxc = W * .50 + offX * .8, pyc = H * (isPortrait() ? .606 : .574) + offY * .8;
        if (halo > 0.01) {
          const hd = piscesW * 1.6;
          ctx.globalAlpha = 0.06 * halo;
          ctx.drawImage(sprites[3], pxc - hd / 2, pyc - hd * 0.57 / 2, hd, hd * 0.57);
        }
        ctx.globalAlpha = vis * (0.44 + 0.06 * halo);
        ctx.drawImage(piscesSprite, pxc - piscesW / 2, pyc - piscesH / 2, piscesW, piscesH);
      }
    }

    // 银河浮动粒子
    for (const g of galaxy) {
      const curl = Math.sin(t * g.cf + g.ph) * g.curl;
      g.x += (g.vx + g.nx * curl) * dt;
      g.y += (g.vy + g.ny * curl) * dt;
      wrapGalaxy(g);
      const px = g.x + Math.sin(t * g.wf + g.ph) * g.wob + offX;
      const py = g.y + Math.cos(t * g.wf * 0.8 + g.ph) * g.wob + offY;
      const a = g.a * (0.60 + 0.40 * Math.sin(t * g.tw + g.ph)) * (0.82 + 0.35 * musicPulse);
      if (a <= 0.01) continue;
      const d = g.r * (film?13.5:9.8) * (1 + 0.12 * musicPulse);
      if (px < -d || px > W + d || py < -d || py > H + d) continue;
      if (fx.beams && warp > 0.04 && g.r>2.49) {
        const dx0 = px - gwcx, dy0 = py - gwcy;
        const dl = Math.hypot(dx0, dy0) || 1;
        const sl = warp * (10 + g.r * 11);
        const ux = dx0 / dl, uy = dy0 / dl;
        ctx.globalAlpha = Math.min(0.23, a * 0.28 * warp);
        ctx.lineWidth = Math.max(0.7, g.r * 0.5);
        ctx.beginPath();
        ctx.moveTo(px - ux * sl, py - uy * sl);
        ctx.lineTo(px + ux * sl * 0.2, py + uy * sl * 0.2);
        ctx.stroke();
      }
      ctx.globalAlpha = Math.min(1, a);
      ctx.drawImage(sprites[g.ci], px - d / 2, py - d / 2, d, d);
    }
    drawMeteors(offX, offY);
    if(gpu)gpu.ocean(t,disp,offX,offY);

    // 跃迁柔光：椭圆虹彩薄雾，让散开 / 收拢时的粒子团更饱满、过渡更柔
    ctx.globalAlpha = 1;
    if (warp > 0.015) {
      const bcy = H * ((H > W * 1.12) ? 0.57 : 0.51);
      const wa = warp * (0.55 + 0.45 * musicPulse) * 0.48;
      ctx.save();ctx.translate(W*.5,bcy);ctx.rotate(-.36);
      ctx.globalAlpha=wa;ctx.drawImage(warpMist,-W*.46,-H*.38,W*.92,H*.76);

      ctx.restore();
    }

    // 风影：从圣诞树右侧拉出的风洞尾流，additive 轻叠在银河上，位于树和风带之下
    ctx.globalCompositeOperation = 'lighter';
    drawWindWake(t, dt);
    drawRibbons(false, t);              // 远处的风带在树后
    drawDust(false, t);                 // 远处的冰尘微粒

    // 圣诞树
    drawSnow(false, t);                 // 远处雪花落在树后
    const cosY = Math.cos(rot.y), sinY = Math.sin(rot.y);
    const cosX = Math.cos(rot.x), sinX = Math.sin(rot.x);
    const portrait = isPortrait();
    const compact=H>=W&&W<=960;
    const centerY=compact?.538:portrait?.56:.513;
    const yLimit=(compact?Math.min(.855,1-116/H):.951)-centerY;
    const tiltScale=(cosX+1.25*sinX)*CAM_D/(CAM_D+sinX-1.25*cosX);
    const S=Math.min(H*.309,W*(portrait?.43:.40),H*yLimit/Math.max(1.21,tiltScale))*near;
    const cx=W*(.5+camX),cy=H*(centerY+camY);
    const breathe = 0.93 + 0.04 * Math.sin(t * 0.45) + 0.15 * musicPulse;   // 缓慢呼吸 + 踩拍提亮
    const unit = Math.max(W, H);
    const gcx = W / 2, gcy = H / 2;

    // 把固定主光反向旋转到模型空间：逐粒子只需一次点乘，不必旋转法线
    const ly1 = LIGHT.y * cosX + LIGHT.z * sinX;
    const lz1 = -LIGHT.y * sinX + LIGHT.z * cosX;
    const lx = LIGHT.x * cosY - lz1 * sinY;
    const ly = ly1;
    const lz = LIGHT.x * sinY + lz1 * cosY;

    // 暴风雪侧逆光：来自右侧的冷光（只在风暴里生效，随阵风和节拍明暗起伏）
    const rl1 = LIGHT_RIM.y * cosX + LIGHT_RIM.z * sinX;
    const rl2 = -LIGHT_RIM.y * sinX + LIGHT_RIM.z * cosX;
    const rlx = LIGHT_RIM.x * cosY - rl2 * sinY;
    const rly = rl1;
    const rlz = LIGHT_RIM.x * sinY + rl2 * cosY;
    const rimPower = storm * (0.65 + 0.16 * Math.sin(t * 2.1) + .78 * musicPulse);

    // 全息星图环：树底一圈旋转刻度星盘，风暴里越转越快、刻度随拍发抖
    const ringFade = clamp(1 - disp * 1.3, 0, 1);
    waterfall.tick(t,disp);
    if (ringFade > 0.01) {
      const R0 = TREE_R * 1.36 * Math.min(1,.345*W/S);
      const yR = -TREE_H / 2 + 0.013;
      const jitA = Math.min(1.8, bstorm) * (0.012 + 0.02 * musicPulse);
      ctx.lineCap = 'butt';
      // 外圈细环
      ctx.globalAlpha = 1;
      ctx.strokeStyle = `rgba(140, 195, 255, ${(0.5 * ringFade).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      const SEG = 56;
      for (let i = 0; i <= SEG; i++) {
        const a = ringRot + (i / SEG) * TAU;
        const rr = R0 * 1.16 + Math.sin(a * 3 + ringRot) * 0.004;
        const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
        const X1 = x * cosY + z * sinY, Z1 = -x * sinY + z * cosY;
        const Y2 = yR * cosX - Z1 * sinX, Z2 = yR * sinX + Z1 * cosX;
        const pp = CAM_D / (CAM_D - Z2);
        const px = cx + X1 * pp * S, py = cy - Y2 * pp * S;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      // 刻度线：每 4 根一根长刻度
      ctx.strokeStyle = `rgba(165, 215, 255, ${(0.69 * ringFade).toFixed(3)})`;
      ctx.beginPath();
      const NT = 120;
      for (let i = 0; i < NT; i++) {
        const major = i % 4 === 0;
        const a = ringRot + (i / NT) * TAU + Math.sin(ringRot * 7 + i) * jitA;
        const rIn = R0;
        const rOut = R0 + (major ? 0.085 : 0.04) * (1 + Math.sin(t * 9 + i * 1.7) * storm * 0.3);
        const xa = Math.cos(a) * rIn, za = Math.sin(a) * rIn;
        const Xa = xa * cosY + za * sinY, Za = -xa * sinY + za * cosY;
        const Ya = yR * cosX - Za * sinX, Z2a = yR * sinX + Za * cosX;
        const pa = CAM_D / (CAM_D - Z2a);
        ctx.moveTo(cx + Xa * pa * S, cy - Ya * pa * S);
        const xb = Math.cos(a) * rOut, zb = Math.sin(a) * rOut;
        const Xb = xb * cosY + zb * sinY, Zb = -xb * sinY + zb * cosY;
        const Yb = yR * cosX - Zb * sinX, Z2b = yR * sinX + Zb * cosX;
        const pb = CAM_D / (CAM_D - Z2b);
        ctx.lineTo(cx + Xb * pb * S, cy - Yb * pb * S);
      }
      ctx.stroke();
    }

    drawMorphFx(t, warp, disp, S, cx, cy);      // 柔和量子涟漪 + 星尘涡旋（光束之外的过渡效果）

    const drawBeams=warp>.006&&fx.beams;
    const beamScale=clamp(Math.min(W,H)/940,.74,1.2),beamPower=warp*(.92+.08*Math.sin(t*2.7));

    waterfall.ring(false,t,S,cx,cy,cosY,sinY,cosX,sinX);
    waterfall.fall(false,t,S,cx,cy,cosY,sinY,cosX,sinX);
    trail(false,t,ringFade,S,cx,cy,cosY,sinY,cosX,sinX);
    const wave=1.29-1.92*disp;
    canopy(t,disp,S,cx,cy,cosY,sinY,cosX,sinX,wave);
    for (const p of tree) {
      // 消散进度：每颗粒子延迟不同，错峰离开，看起来像从枝头一缕缕被风吹散
      let e = 0;
      if(disp>=.99999)e=1;
      else if (disp > 0.001) {
        const plain=ramp((disp-p.sDelay)/(1-p.sDelay));
        const delay=(1.-p.slice)*.49+.50*p.sDelay;
        const swept=ramp((disp-delay)/.37);
        e=plain+(swept-plain)*tideMix;
      }

      // 银河态：沿银河带漂移、闪烁的星尘位置与外观
      let gx = 0, gy = 0, gd = 0, ga = 0;
      if (e > 0.001) {
        let al = p.sAl + t * p.sSpd;
        al = ((al + 0.85) % 1.7 + 1.7) % 1.7 - 0.85;
        const perp = p.sPerp + Math.sin(t * p.sCf + p.sPh) * p.sCurl;
        gx = gcx + BAND.ax * al * unit + BAND.bx * perp * unit + Math.sin(t * p.sWf + p.sPh) * p.sWob;
        gy = gcy + BAND.ay * al * unit + BAND.by * perp * unit + Math.cos(t * p.sWf * 0.8 + p.sPh) * p.sWob;
        gd = p.sR * (film?12.5:9.6) * (1 + 0.12 * musicPulse);
        ga = p.sA * (0.58 + 0.42 * Math.sin(t * p.sTw + p.sPh)) * (0.82 + 0.35 * musicPulse);
      }

      // 已经完全散开：只作为银河星尘绘制
      if (e >= 0.999) {
        if (ga > 0.01 && gx > -gd && gx < W + gd && gy > -gd && gy < H + gd) {
          ctx.globalAlpha = Math.min(1, ga);
          ctx.drawImage(sprites[p.sCi], gx - gd / 2, gy - gd / 2, gd, gd);
        }
        
        continue;
      }

      // 树状态投影（内联，不分配临时对象）
      const x1 = p.x * cosY + p.z * sinY;
      const z1 = -p.x * sinY + p.z * cosY;
      const y2 = p.y * cosX - z1 * sinX;
      const z2 = p.y * sinX + z1 * cosX;
      const persp = CAM_D / (CAM_D - z2);
      let sx = cx + x1 * persp * S;
      let sy = cy - y2 * persp * S;
      if (storm > 0.01) {
        // 暴风雪里树身被风吹得微微颤动
        sx += Math.sin(t * 11 + p.ph) * storm * 1.1;
        sy += Math.cos(t * 9 + p.ph * 1.7) * storm * .85;
      }

      let d = 0, a = 0, ci = 0;
      if (sx > -40 && sx < W + 40 && sy > -40 && sy < H + 40) {
        const ndl = Math.max(0, p.nx * lx + p.ny * ly + p.nz * lz);
        const ndl2 = storm > 0.01 ? Math.max(0, p.nx * rlx + p.ny * rly + p.nz * rlz) : 0;
        const rimAmt = ndl2 * rimPower;                       // 风暴冷光在树面上的受光量
        const depth = clamp((z2 + TREE_R * 1.1) / (TREE_R * 2.2), 0, 1);
        const viewZ=z1/p.localR;
        const rim=smooth(.66,1,p.reach)*(1-smooth(.18,.78,Math.abs(viewZ)));
        const face=smooth(-.68,.59,viewZ);
        const depthGate=p.y>1?.85:(.31+.69*face)*(.60+.40*smooth(.1,.78,p.reach));
        const sweep=tideMix*warp*Math.exp(-((p.slice-wave)**2)*150);
        const shade=(.49+.71*ndl+.37*p.lit+.82*rimAmt+rim*.39+sweep*.94)*depthGate;   // 主光 + 顶部星光 + 侧逆光（暗部更沉、亮部更透）
        const tw = p.spark
          ? 0.55 + 0.45 * Math.sin(t * p.tw * 2.4 + p.ph)
          : 0.80 + 0.20 * Math.sin(t * p.tw * 2 + p.ph);
        a=p.a*shade*(.82+.18*depth)*tw*breathe;
        d = p.s*persp*S*7.65*(.72+.27*face+.20*ndl+.14*rimAmt);
        // 受光面（含风暴侧逆光）往冰白靠、背光面往深蓝紫靠
        ci = p.acc >= 0 ? p.acc : clamp(Math.round(p.ci + (0.55 - ndl - rimAmt * 1.05) * 4.8), 0, 9);
      } else if (e <= 0.001) {
        continue;
      }

      if (e <= 0.001) {
        ctx.globalAlpha = Math.min(1, a);
        if(p.spark&&p.y<1&&p.ph<3.9){
          const shimmer=Math.pow(.5+.5*Math.cos(t*2.67+p.ph*50),8);
          ctx.globalAlpha=Math.min(1,a*1.46);
          ctx.drawImage(sprites[13],sx-d*.8,sy-d*.8,d*1.6,d*1.6);
          if(shimmer>.07){ctx.globalAlpha=shimmer*.87*clamp(a*2,0,1);const r=d*(.56+.68*shimmer);ctx.drawImage(glint,sx-r,sy-r,2*r,2*r)}
          const cw=Math.max(.85,d*.155);
          ctx.globalAlpha=Math.min(1,a*0.98);
          ctx.fillStyle='rgba(255,247,226,1)';
          ctx.beginPath();ctx.arc(sx,sy,cw*.5,0,TAU);ctx.fill();
        }else{
          ctx.drawImage(sprites[ci], sx - d / 2, sy - d / 2, d, d);
          // 高清亮芯：只给较大的/带金光的粒子补清晰焦点，细针叶保留柔雾质感，避免整棵树白成一片
          if (p.s > 0.0052 || p.acc >= 0) {
            const cw = Math.max(.74,d*.16);
            ctx.globalAlpha = Math.min(1, a * 0.95);
            ctx.fillStyle = p.acc >= 0 ? 'rgba(255,246,220,1)' : 'rgba(224,246,255,1)';
            ctx.beginPath(); ctx.arc(sx, sy, cw * 0.5, 0, TAU); ctx.fill();
          }
        }
        
        continue;
      }

      // 过渡：先沿椭圆向外绽放，再滑入银河；不再从树心直接拉成一根竖直光柱
      const w = 1 - e;
      // 让迁移路径顺着银河弯曲，减少穿过中心的长直线。
      const side=gx<cx?-1:1;
      const bend=(.072+.048*p.reach)*S;
      const mx=.52*sx+.48*gx+side*(bend+.10*S*Math.sin(p.ph))+.33*p.sSx;
      const my=.55*sy+.45*gy-.15*(gx-sx)+.48*p.sSy+.12*S*Math.sin(p.sPh);
      let px=w*w*sx+2*w*e*mx+e*e*gx;
      let py=w*w*sy+2*w*e*my+e*e*gy;
      let orbitX=0,orbitY=0;
      if(orbitMix>.001){
        const f=orbitMix*Math.sin(e*Math.PI)**2;
        const turn=2.35*e+.75*p.slice,dx=px-cx,dy=py-cy;
        const x=Math.cos(turn)*dx-Math.sin(turn)*dy;
        const y=Math.sin(turn)*dx+Math.cos(turn)*dy;
        orbitX=f*(x-dx);orbitY=f*(y-dy);
        px+=orbitX;py+=orbitY;
      }
      const dd = d + (gd - d) * e;
      const aa = a * w + ga * e;
      if (aa > 0.01 && dd > 0.5) {
        // 跃迁光尾：缩短成流星拖尾——靠近粒子的头段亮而清晰，尾段细而淡，外层再铺柔光
        if(drawBeams&&p.beam&&e>.07){
          const speed=Math.sin(e*Math.PI), k=rot.disT<rot.dis?1:-1;
          const waveA=smooth(-.26,-.06,e-p.begin)*(1-smooth(.10,.32,e-p.begin));
          const strength=beamPower*speed*waveA*.84;
          const len=(.026+.050*p.sA)*speed*warp;
          const q=clamp(e+k*len,0,1),v=1-q;
          let X=v*v*sx+2*v*q*mx+q*q*gx,Y=v*v*sy+2*v*q*my+q*q*gy;
          let ox=0,oy=0;
          if(orbitMix>.001){
            const f=orbitMix*Math.sin(q*Math.PI)**2,turn=2.35*q+.75*p.slice;
            const dx=X-cx,dy=Y-cy;
            ox=f*(Math.cos(turn)*dx-Math.sin(turn)*dy-dx);
            oy=f*(Math.sin(turn)*dx+Math.cos(turn)*dy-dy);
            X+=ox;Y+=oy;
          }
          const h=(e+q)*.5,j=1-h;
          if(strength>.004&&gpu){
            gpu.beam(px,py,X,Y,j*j*sx+2*j*h*mx+h*h*gx+.5*(orbitX+ox),j*j*sy+2*j*h*my+h*h*gy+.5*(orbitY+oy),
              beamScale,p.hue,strength,(-t*68+p.hue*5)%6.05);
          }else if(strength>.004){
            const dx=X-px,dy=Y-py,L=Math.sqrt(dx*dx+dy*dy);
            if(L>.1){
              ctx.setTransform(DPR*dx/L,DPR*dy/L,-DPR*dy/L,DPR*dx/L,px*DPR,py*DPR);
              ctx.globalAlpha=strength;ctx.drawImage(beamTiles[p.hue],0,-4*beamScale,L,8*beamScale);
              ctx.fillStyle='#effaff';ctx.globalAlpha=strength*.32;
              for(let xx=((t*68-p.hue*5)%6.05+6.05)%6.05;xx<L*.6;xx+=6.05)
                ctx.fillRect(xx,-.65*beamScale,1.48,1.3*beamScale);
              ctx.setTransform(DPR,0,0,DPR,0,0)
            }
          }

        }
        const spr = e < 0.5 ? sprites[ci] : sprites[p.sCi];
        ctx.globalAlpha = Math.min(1, aa);
        ctx.drawImage(spr, px - dd / 2, py - dd / 2, dd, dd);
      }

    }

    // 树饰层：螺旋灯串 + 高清彩球（带高光和反光）；散开时先淡出，不参与光束
    const ornFade = clamp(1 - disp * 3.2, 0, 1);
    if (ornFade > 0.01) {
      // 螺旋灯串：小珍珠灯（柔光光晕 + 清晰灯芯）
      for (const o of treeGarland) {
        const x1 = o.x * cosY + o.z * sinY, z1 = -o.x * sinY + o.z * cosY;
        const y2 = o.y * cosX - z1 * sinX, z2 = o.y * sinX + z1 * cosX;
        const persp = CAM_D / (CAM_D - z2);
        let sx = cx + x1 * persp * S, sy = cy - y2 * persp * S;
        if (storm > 0.01) { sx += Math.sin(t * 11 + o.ph) * storm * 1.4; sy += Math.cos(t * 9 + o.ph * 1.7) * storm * 1.0; }
        if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 20) continue;
        const depth = clamp((z2 + TREE_R * 1.1) / (TREE_R * 2.2), 0, 1);
        const tw = 0.55 + 0.45 * Math.sin(t * o.tw * 2.2 + o.ph);
        const rad=Math.max(.8,o.size*persp*S);
        const lean=.14+.86*smooth(-.6,.35,z1/Math.max(.06,Math.hypot(o.x,o.z)));
        ctx.globalAlpha = (0.16 + 0.24 * depth) * ornFade * tw*lean;
        ctx.drawImage(sprites[o.pal], sx - rad * 3.2, sy - rad * 3.2, rad * 6.4, rad * 6.4);
        ctx.globalAlpha = Math.min(1, (0.62 + 0.38 * tw) * ornFade * lean*(0.55 + 0.45 * depth));
        ctx.fillStyle = o.col;
        ctx.beginPath(); ctx.arc(sx, sy, Math.max(0.65, rad * 0.62), 0, TAU); ctx.fill();
      }
      // 彩球：玻璃球体渐变 + 左上高光 + 高光弧 + 底部环境反光
      for (const o of treeOrnaments) {
        const x1 = o.x * cosY + o.z * sinY, z1 = -o.x * sinY + o.z * cosY;
        const y2 = o.y * cosX - z1 * sinX, z2 = o.y * sinX + z1 * cosX;
        const persp = CAM_D / (CAM_D - z2);
        let sx = cx + x1 * persp * S, sy = cy - y2 * persp * S;
        if (storm > 0.01) { sx += Math.sin(t * 11 + o.ph) * storm * 1.8; sy += Math.cos(t * 9 + o.ph * 1.7) * storm * 1.3; }
        if (sx < -30 || sx > W + 30 || sy < -30 || sy > H + 30) continue;
        const depth = clamp((z2 + TREE_R * 1.1) / (TREE_R * 2.2), 0, 1);
        const radial=Math.max(.065,Math.hypot(o.x,o.z));
        const show=.085+.915*smooth(-.52,.43,z1/radial);
        const R=Math.max(1.5,o.size*persp*S*(.77+.23*show));
        const tw = 0.82 + 0.18 * Math.sin(t * o.tw * 1.6 + o.ph);
        ctx.globalAlpha=ornFade*show*(.72+.28*tw)*(.94+.06*depth);
        ctx.drawImage(ornTextures[o.pal],sx-R*3.4,sy-R*3.4,R*6.8,R*6.8);

      }
      ctx.globalAlpha = 1;
    }

    ctx.globalAlpha=1;

    tideBand(wave,S,cx,cy,cosY,sinY,cosX,sinX,t);
    trail(true,t,ringFade,S,cx,cy,cosY,sinY,cosX,sinX);
    const starFade = (1-tideMix)*clamp(1-disp*1.35,0,1)+tideMix*(1-smooth(.075,.28,disp));
    if (starFade > 0.01) {
      const sc = project(0, STAR_Y, 0, cosY, sinY, cosX, sinX, S, cx, cy);
      const pulse = 0.92 + 0.08 * Math.sin(t * 2.1) + 0.24 * musicPulse;
      const glowD = S * 0.46 * sc.persp * pulse;
      ctx.globalAlpha = (0.30 + 0.07 * Math.sin(t * 2.1) + 0.18 * musicPulse) * starFade;
      ctx.drawImage(sprites[0], sc.sx - glowD / 2, sc.sy - glowD / 2, glowD, glowD);
      const haloD = S * 1.05 * sc.persp * pulse;
      ctx.globalAlpha = (0.16 + 0.04 * Math.sin(t * 1.3 + 1) + 0.12 * musicPulse) * starFade;
      ctx.drawImage(sprites[3], sc.sx - haloD / 2, sc.sy - haloD / 2, haloD, haloD);
      // 横向宽银幕光斑：一条很淡的水平光带，镜头感
      const flW = S * 1.93 * sc.persp * pulse;
      const flH = flW / 16;
      ctx.globalAlpha = (0.45 + 0.07 * Math.sin(t * 1.7 + 2) + 0.26 * musicPulse) * starFade;
      ctx.drawImage(flareSprite, sc.sx - flW / 2, sc.sy - flH / 2, flW, flH);
      // 星顶高清高光：白热星核 + 四芒闪光，让树的最高点更亮更利落
      const sp = 0.88 + 0.12 * Math.sin(t * 2.3) + 0.20 * musicPulse;
      const coreR = Math.max(1.6, S * 0.036 * sc.persp * sp);
      ctx.globalAlpha = 0.95 * starFade;
      ctx.fillStyle = 'rgba(255, 255, 255, 1)';
      ctx.beginPath(); ctx.arc(sc.sx, sc.sy, coreR * 0.42, 0, TAU); ctx.fill();
      const gs1 = S * 0.25 * sc.persp * sp;
      ctx.globalAlpha = 0.90 * starFade;
      ctx.drawImage(glint, sc.sx - gs1, sc.sy - gs1, gs1 * 2, gs1 * 2);
      const gs2 = S * 0.10 * sc.persp * sp;
      ctx.save();
      ctx.translate(sc.sx, sc.sy);
      ctx.rotate(Math.PI / 4);
      ctx.globalAlpha = 0.52 * starFade;
      ctx.drawImage(glint, -gs2, -gs2, gs2 * 2, gs2 * 2);
      ctx.restore();
    }

    waterfall.ring(true,t,S,cx,cy,cosY,sinY,cosX,sinX);
    waterfall.fall(true,t,S,cx,cy,cosY,sinY,cosX,sinX);
    drawSnow(true, t);                  // 近处雪花飘在树前
    drawRibbons(true, t);               // 近处的风带掠过树前
    drawDust(true, t);                  // 近处的冰尘微粒

    if(gpu)gpu.flush();panel(now);
    requestAnimationFrame(frame);
  }

  // ---------- 背景音乐：Web Audio 实时合成（无需外部音频文件） ----------
  // 铺底：D 大调的 Dmaj7 - Bm7 - Gmaj7 - A 缓慢循环；旋律：D 大调五声音阶的八音盒式随机游走
  const CHORDS = [
    [50, 57, 61, 66],   // D3 A3 C#4 F#4
    [47, 54, 57, 62],   // B2 F#3 A3 D4
    [43, 50, 54, 59],   // G2 D3 F#3 B3
    [45, 52, 57, 61],   // A2 E3 A3 C#4
  ];
  const SCALE = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86];
  const MUSIC_VOL = 0.8;
  const music = {
    ctx: null, master: null, delay: null, on: false, synthOn: false,
    timer: 0, nextChord: 0, nextNote: 0, chordIdx: 0, noteIdx: 4,
  };

  const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function initAudio() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    const ac = new AC();
    const master = ac.createGain();
    master.gain.value = 0;
    master.connect(ac.destination);
    // 回声延时给音符一点空灵感
    const delay = ac.createDelay(1.0);
    delay.delayTime.value = 0.34;
    const fb = ac.createGain(); fb.gain.value = 0.32;
    const wet = ac.createGain(); wet.gain.value = 0.32;
    delay.connect(fb); fb.connect(delay);
    delay.connect(wet); wet.connect(master);
    music.ctx = ac; music.master = master; music.delay = delay;
    return true;
  }

  function tone(midi, when, dur, vel, type, attack, release, toDelay, detune) {
    const ac = music.ctx;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(midiToFreq(midi), when);
    if (detune) osc.detune.setValueAtTime(detune, when);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(vel, when + attack);
    g.gain.setValueAtTime(vel, when + Math.max(attack, dur - release));
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(g);
    g.connect(music.master);
    if (toDelay) g.connect(music.delay);
    osc.start(when);
    osc.stop(when + dur + 0.05);
  }

  function playPad(chord, when) {
    for (const m of chord) {
      tone(m, when, 8.4, 0.034, 'sine', 2.0, 3.0, false, 0);
      tone(m, when, 8.4, 0.011, 'triangle', 2.4, 3.0, false, 5);
    }
  }
  function playBell(midi, when, vel) {
    tone(midi, when, 2.9, vel, 'sine', 0.008, 2.7, true, 0);            // 基音
    tone(midi + 12, when, 1.1, vel * 0.24, 'sine', 0.006, 1.0, true, 0); // 泛音，让音色像小铃铛
  }

  function scheduleMusic() {
    const ac = music.ctx;
    if (!ac || !music.synthOn || ac.state !== 'running') return;
    const ahead = ac.currentTime + 1.6;
    while (music.nextChord < ahead) {
      playPad(CHORDS[music.chordIdx % CHORDS.length], music.nextChord);
      music.chordIdx++;
      music.nextChord += 7.6;
    }
    while (music.nextNote < ahead) {
      if (Math.random() < 0.7) {
        const moves = [-2, -1, -1, 0, 1, 1, 2, 3, -3];
        const mv = moves[Math.floor(Math.random() * moves.length)];
        music.noteIdx = clamp(music.noteIdx + mv, 0, SCALE.length - 1);
        playBell(SCALE[music.noteIdx], music.nextNote, 0.085 + Math.random() * 0.04);
      }
      music.nextNote += 0.62 + Math.random() * 0.26;
    }
  }

  // ---------- 背景音乐播放层 ----------
  // 优先播放同目录下的音频文件：把下载好的歌曲（建议命名 bgm.mp3）放到 index.html 旁边即可；
  // 找不到文件时自动回退到上面的实时合成氛围乐，保证页面不会没有声音。
  const BGM_VOLUME = film?.59:.85;
  const BGM_CANDIDATES = ['bgm.mp3'];
  const bgm = { el: null, idx: 0, failed: false, fadeTimer: 0 };
  const soundBtn = document.getElementById('sound');
  const soundLabel = document.getElementById('soundLabel');

  function updateSoundBtn() {
    soundBtn.classList.toggle('on', music.on);
    soundBtn.setAttribute('aria-pressed', music.on ? 'true' : 'false');
    soundLabel.textContent = T ? T.t(music.on ? 'sound.on' : 'sound.off') : (music.on ? 'Sound On' : 'Sound Off');
  }

  function fadeBgm(target) {
    clearInterval(bgm.fadeTimer);
    bgm.fadeTimer = setInterval(() => {
      const el = bgm.el;
      if (!el) { clearInterval(bgm.fadeTimer); bgm.fadeTimer = 0; return; }
      const diff = target - el.volume;
      if (Math.abs(diff) < 0.02) {
        el.volume = clamp(target, 0, 1);
        if (target <= 0) el.pause();
        clearInterval(bgm.fadeTimer);
        bgm.fadeTimer = 0;
        return;
      }
      el.volume = clamp(el.volume + diff * 0.12, 0, 1);
    }, 40);
  }
  // 默认自动播放：浏览器允许时打开页面直接出声；被自动播放策略拦下时，
  // 等首次触摸 / 拖动 / 滚动 / 按键自然发生时自动接上（不需要点声音按钮）。
  // 一旦用户手动点过声音按钮，就完全听从用户，不再自动恢复播放。
  let autoStartPending = true;
  let autoStartArmed = false;
  const AUTO_START_EVENTS = ['pointerdown', 'touchstart', 'touchend', 'click', 'wheel', 'keydown'];
  function autoStartOnGesture(e) {
    if (!autoStartPending) return;
    if (e && e.target && e.target.closest && e.target.closest('#sound')) return;
    startMusic();
    if ((music.ctx && music.ctx.state === 'running') || (bgm.el && !bgm.el.paused)) disarmAutoStart();
  }
  function armAutoStart() {
    if (autoStartArmed) return;
    autoStartArmed = true;
    for (const ev of AUTO_START_EVENTS) {
      window.addEventListener(ev, autoStartOnGesture, { capture: true, passive: true });
    }
  }
  function disarmAutoStart() {
    autoStartPending = false;
    if (!autoStartArmed) return;
    autoStartArmed = false;
    for (const ev of AUTO_START_EVENTS) {
      window.removeEventListener(ev, autoStartOnGesture, { capture: true });
    }
  }

  function playBgm() {
    if (!bgm.el) return;
    const el = bgm.el;
    let p = null;
    try { p = el.play(); } catch (err) { p = null; }
    if (p && p.then) {
      p.then(() => {
        if (music.on) disarmAutoStart();   // 自动起播成功：不再需要首次手势兜底
      }, () => {
        if (!music.on) return;
        // 没有用户手势时被浏览器拦截：按钮回到静音显示，保留首次手势自动起播
        music.on = false;
        updateSoundBtn();
        clearInterval(bgm.fadeTimer);
        bgm.fadeTimer = 0;
        if (bgm.el === el) { el.pause(); el.volume = 0; }
      });
    } else {
      disarmAutoStart();                   // 老浏览器 play() 不返回 Promise
    }
    fadeBgm(BGM_VOLUME);
  }
  function stopBgm() {
    if (!bgm.el) return;
    fadeBgm(0);
  }
  function loadBgm() {
    if (bgm.el || bgm.failed) return;
    const src = BGM_CANDIDATES[bgm.idx];
    if (!src) { bgm.failed = true; if (music.on) startSynth(); return; }
    const el = new Audio();
    el.preload = 'auto';
    el.loop = true;
    el.volume = 0;
    bgm.el = el;                         // 立即挂上：自动播放 / 首次手势可在用户激活内直接 play()
    el.addEventListener('canplaythrough', () => {
      if (bgm.el !== el) return;
      // 音频就绪时如果仍处于开启状态但尚未播放（例如起播请求早于加载完成），补一次播放
      if (music.on && el.paused && !music.synthOn) playBgm();
    }, { once: true });
    el.addEventListener('error', () => {
      if (bgm.el !== el) return;
      bgm.el = null;
      bgm.idx++;
      loadBgm();                         // 换下一个候选；全部失败则回退到合成器
    }, { once: true });
    el.src = src;
    el.load();
  }

  function startSynth() {
    if (!music.ctx && !initAudio()) return;
    const ac = music.ctx;
    const unlock = () => {
      try {
        const pr = ac.resume();
        if (pr && pr.then) pr.then(() => { if (ac.state === 'running') disarmAutoStart(); }, function () {});
      } catch (err) {}
    };
    if (ac.state === 'running') disarmAutoStart();
    else unlock();
    if (!music.synthOn) {
      music.synthOn = true;
      music.chordIdx = 0;
      music.noteIdx = 4;
      music.nextChord = ac.currentTime + 0.2;
      music.nextNote = ac.currentTime + 1.6;
    }
    music.master.gain.cancelScheduledValues(ac.currentTime);
    music.master.gain.setTargetAtTime(MUSIC_VOL, ac.currentTime, 0.9);
    if (!music.timer) music.timer = setInterval(scheduleMusic, 350);
    // Keep trying to resume while the context is locked (Android WebView / autoplay policy).
    if (!music.watch) music.watch = setInterval(() => {
      if (music.on && music.synthOn && music.ctx && music.ctx.state === 'suspended') unlock();
    }, 900);
    if (ac.state === 'suspended') {
      const retry = () => { if (music.on && music.synthOn && music.ctx) unlock(); };
      window.addEventListener('pointerdown', retry, { passive: true });
      window.addEventListener('touchstart', retry, { passive: true });
      window.addEventListener('touchend', retry, { passive: true });
      window.addEventListener('click', retry, { passive: true });
    }
  }
  function stopSynth() {
    music.synthOn = false;
    if (music.ctx) {
      const ac = music.ctx;
      music.master.gain.cancelScheduledValues(ac.currentTime);
      music.master.gain.setTargetAtTime(0, ac.currentTime, 0.35);
    }
    if (music.timer) { clearInterval(music.timer); music.timer = 0; }
  }

  function startMusic() {
    music.on = true;
    updateSoundBtn();
    if (bgm.el) playBgm();
    else if (bgm.failed) startSynth();
    else loadBgm();          // 预加载未完成时由 canplaythrough 补播（自动播放或用户点开都适用）
  }
  function stopMusic() {
    music.on = false;
    updateSoundBtn();
    stopBgm();
    stopSynth();
  }

  soundBtn.addEventListener('click', () => {
    disarmAutoStart();       // 用户手动操作后，不再自动恢复播放
    if (music.on) stopMusic();
    else startMusic();
  });

  const byId=id=>document.getElementById(id);
  const button=byId('morphToggle'),stage=byId('phase');
  function gather(){
    stopReplay();
    if(rot.disT!==0||!dynamicMode)setMode(true);
  }
  function scatter(){
    stopReplay();modeMove=null;
    setMode(false);rot.disT=1;
    if(!morphFxEnabled)rot.dis=1;
  }
  const stageAPI={
    gather,scatter,
    rotate(dx,dy){stopReplay();rot.y+=dx;rot.xt=clamp(rot.xt+dy,-.28,.55);rot.vy=0},
    burst(){if(rot.dis>.07)gather();else waterfall.relight()},
    replay(){replay.click()},
    state(){return {formed:1-rot.dis,engine:canvas.dataset.renderer,angle:rot.y,storm}}
  };
  window.pelagia=Object.freeze(stageAPI);
  button.addEventListener('click',()=>rot.disT>.5?gather():scatter());
  const focus=()=>{document.body.classList.toggle('quiet');byId('hideUi').setAttribute('aria-pressed',String(document.body.classList.contains('quiet')))};
  const fullscreen=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
    catch{focus()}
  };
  byId('hideUi').onclick=focus;
  byId('full').onclick=fullscreen;
  if(!document.fullscreenEnabled||window.PELAGIA_APP)byId('full').hidden=true;
  document.addEventListener('keydown',e=>{
    if(e.repeat||e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.code==='KeyH')focus();
    if(e.code==='KeyF'&&!byId('full').hidden)fullscreen();
    if(e.code==='KeyR')stageAPI.replay();
    if(e.code==='Escape'&&document.body.classList.contains('quiet'))focus();
  });
  let panelUpdate=0,prevPercent=-1,prevHeading=-1;
  function panel(t){
    if(t<panelUpdate||document.body.classList.contains('quiet'))return;
    panelUpdate=t+66;
    const d=Math.round(100*(1-rot.dis)),a=(Math.round(rot.y*180/Math.PI)%360+360)%360;
    if(a!==prevHeading){
      byId('az').textContent=String(a).padStart(3,'0')+'°';
      byId('dial').setAttribute('transform','rotate('+a+' 43 43)');
      byId('ruler').style.backgroundPositionX=-(a%15)*4+'px';
      prevHeading=a
    }
    if(d!==prevPercent){
      byId('loadArc').setAttribute('stroke-dasharray',(d*2.199)+' 220');
      stage.textContent=T ? T.t(d<2?'sonar.drift':d>98?'sonar.orbit':rot.disT<rot.dis?'sonar.gather':'sonar.scatter') : (d<2?'DRIFT':d>98?'IN ORBIT':rot.disT<rot.dis?'GATHER':'SCATTER');
      byId('ratio').textContent=T ? T.t('sonar.ratio',{d:String(d).padStart(3,'0')}) : String(d).padStart(3,'0')+'% FORMED';
      prevPercent=d;
    }
    const title=T ? T.t(rot.disT>.5?'morph.form':'morph.scatter') : (rot.disT>.5?'FORM TREE':'SCATTER');
    if(byId('morphName').textContent!==title)byId('morphName').textContent=title;
  }


  armAutoStart();
  loadBgm();                 // 预加载音频文件（若有）
  startMusic();              // 立即尝试起播；被自动播放策略拦截时由手势/定时器恢复
  const resumeAudio = () => {
    if (music.on && music.synthOn && music.ctx && music.ctx.state === 'suspended') {
      try { music.ctx.resume(); } catch (err) {}
    }
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) resumeAudio(); });
  window.addEventListener('pelagia-resume', resumeAudio);

  updateBlizzardUI();
  resize();
  buildTree();
  boughData=new Float32Array(boughData);
  updateTeleParts();
  if (T) {
    const langBtn = byId('lang');
    if (langBtn) langBtn.onclick = () => T.toggle();
    T.onChange(() => {
      l1El.textContent = T.t(dynamicMode ? 'title.dynamic' : 'title.silent');
      prevPercent = -1; prevHeading = -1; teleLvl = -1;
      updateBlizzardUI();
      updateSoundBtn();
    });
  }
  requestAnimationFrame(frame);
})();
