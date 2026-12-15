// Global EN/ZH switch. Static labels use data-i18n* attributes; dynamic text calls PelagiaI18n.t().
(() => {
  'use strict';
  const STR = {
    'doc.title': ['Pelagia · Silent Night', 'Pelagia · 静夜'],
    'kicker': ['Winter Solstice &nbsp; / &nbsp; 2026', '冬至 &nbsp; / &nbsp; 2026'],
    'title.silent': ['Silent', '静夜'],
    'title.dynamic': ['Dynamic', '动态'],
    'title.night': ['Night', '圣诞'],
    'title.switch': ['Switch mode', '切换模式'],
    'caption': ['Drag to rotate.<br>Scroll or pinch to gather.', '拖动旋转。<br>滚轮或双指缩放控制聚散。'],
    'meta.rotate': ['Drag to rotate', '拖动旋转'],
    'meta.mouse': ['Scroll to gather', '滚轮聚散'],
    'meta.touch': ['Pinch to gather', '双指聚散'],
    'sound.on': ['Sound On', '声音开'],
    'sound.off': ['Sound Off', '声音关'],
    'sound.toggle': ['Toggle sound', '开关声音'],
    'coords.name': ['Orion Field &nbsp; / &nbsp; NGC 1976', '猎户座星云 &nbsp; / &nbsp; NGC 1976'],
    'tele.storm': ['Storm', '风暴'],
    'tele.particles': ['Particles', '粒子'],
    'tele.sync': ['Sync', '同步'],
    'blizzard.title': ['Blizzard', '暴风雪'],
    'blizzard.level': ['LVL {n}', '等级 {n}'],
    'blizzard.aria': ['Blizzard {n} / 7', '暴风雪 {n} / 7'],
    'fx.title': ['Transition', '过渡效果'],
    'fx.tide': ['TIDE', '潮汐'],
    'fx.beams': ['BEAMS', '光束'],
    'fx.ripple': ['RIPPLES', '涟漪'],
    'fx.swirl': ['SWIRL', '旋涡'],
    'fx.none': ['NONE', '无'],
    'fx.replay': ['REPLAY', '重播'],
    'fx.replayTitle': ['Replay the current transition', '重播当前过渡'],
    'sonar.drift': ['DRIFT', '飘散'],
    'sonar.orbit': ['IN ORBIT', '入轨'],
    'sonar.gather': ['GATHER', '聚拢'],
    'sonar.scatter': ['SCATTER', '散开'],
    'sonar.ratio': ['{d}% FORMED', '{d}% 成树'],
    'morph.form': ['FORM TREE', '聚成树'],
    'morph.scatter': ['SCATTER', '散开'],
    'tool.focus': ['Focus mode · H', '专注模式 · H'],
    'tool.full': ['Fullscreen · F', '全屏 · F'],
    'tool.lang': ['切换语言 · Switch language', '切换语言 · Switch language'],
    'gesture.tab': ['GESTURES', '手势'],
    'pose.fist.name': ['Fist', '握拳'],
    'pose.fist.action': ['Gather', '聚树'],
    'pose.fist.title': ['Close your hand', '握起手掌'],
    'pose.palm.name': ['Open palm', '张掌'],
    'pose.palm.action': ['Scatter', '散开'],
    'pose.palm.title': ['Spread your fingers', '张开五指'],
    'pose.pinch.name': ['Pinch + move', '捏合移动'],
    'pose.pinch.action': ['Rotate', '旋转'],
    'pose.pinch.title': ['Move with thumb and index finger together', '拇指与食指捏合后移动'],
    'pose.v.name': ['V sign', 'V 手势'],
    'pose.v.action': ['Starfall', '星瀑'],
    'pose.v.title': ['Raise your index and middle fingers', '竖起食指和中指'],
    'gesture.camera': ['Enable camera', '开启摄像头'],
    'gesture.cameraStop': ['Stop camera', '关闭摄像头'],
    'gesture.demo': ['Demo', '演示'],
    'gesture.demoStop': ['Stop', '停止'],
    'gesture.live': ['Stop camera or demo', '停止摄像头或演示'],
    'status.off': ['OFF', '关闭'],
    'status.starting': ['Starting', '启动中'],
    'status.showHand': ['Show hand', '请伸出手'],
    'status.hold': ['Hold still', '保持不动'],
    'status.scatter': ['Scatter', '散开'],
    'status.gather': ['Gather', '聚树'],
    'status.rotate': ['Rotate', '旋转'],
    'status.starfall': ['Starfall', '星瀑'],
    'status.demo': ['Demo', '演示'],
    'status.cam': ['Cam', '摄像头'],
    'help.default': ['On-device only · No recording', '仅本机处理 · 不录制'],
    'help.allow': ['Allow video · No audio or uploads', '允许视频 · 不录音、不上传'],
    'help.loading': ['Loading local hand model', '正在加载本地手势模型'],
    'help.face': ['Face the camera with one hand', '单手面对摄像头'],
    'help.demo': ['Gesture demo · Camera off', '手势演示 · 摄像头关闭'],
    'help.hint': ['Tap a pose to preview it', '点一个手势即可预览'],
    'err.blocked': ['Camera blocked. Allow it in Windows or your security app, then try again.', '摄像头被拦截。请在 Windows 或安全软件中放行后重试。'],
    'err.noCamera': ['No camera found. Try Demo.', '未找到摄像头，请试用演示。'],
    'err.busy': ['Camera is busy in another app. Close it and try again.', '摄像头被其他应用占用，请关闭后重试。'],
    'err.unavailable': ['Camera unavailable here. Try Demo.', '此处无法使用摄像头，请试用演示。'],
    'err.noFeed': ['No camera feed. Try Demo.', '无摄像头画面，请试用演示。'],
    'err.disconnected': ['Camera disconnected. Try again.', '摄像头已断开，请重试。'],
    'err.unsupported': ['Camera unavailable. Try Demo.', '摄像头不可用，请试用演示。'],
    'err.tracking': ['Tracking unavailable. Try Demo.', '手势识别不可用，请试用演示。'],
    'err.trackingCtx': ['Tracking unavailable. Try Demo.', '手势识别不可用，请试用演示。']
  };
  const listeners = [];
  let lang = 'en';
  try { const saved = localStorage.getItem('pelagia-lang'); if (saved === 'zh' || saved === 'en') lang = saved; } catch (e) {}
  function t(key, vars) {
    const pair = STR[key];
    let s = pair ? (lang === 'zh' ? pair[1] : pair[0]) : key;
    if (vars) for (const k in vars) s = s.split('{' + k + '}').join(String(vars[k]));
    return s;
  }
  function applyNode(root) {
    root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    root.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
    root.querySelectorAll('[data-i18n-label]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nLabel)); });
    root.querySelectorAll('[data-i18n-title]').forEach(el => { el.setAttribute('title', t(el.dataset.i18nTitle)); });
  }
  function apply() {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.title = t('doc.title');
    applyNode(document);
    const btn = document.getElementById('lang');
    if (btn) {
      btn.textContent = lang === 'zh' ? '中' : 'EN';
      btn.setAttribute('aria-pressed', lang === 'zh' ? 'true' : 'false');
    }
    for (const fn of listeners) { try { fn(lang); } catch (e) { console.warn(e); } }
  }
  function setLang(next) {
    lang = next === 'zh' ? 'zh' : 'en';
    try { localStorage.setItem('pelagia-lang', lang); } catch (e) {}
    apply();
  }
  window.PelagiaI18n = Object.freeze({
    get lang() { return lang; },
    t,
    setLang,
    toggle() { setLang(lang === 'zh' ? 'en' : 'zh'); },
    onChange(fn) { listeners.push(fn); },
    apply
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply);
  else apply();
})();
