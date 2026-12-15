// Independent of the camera and renderer. Input is one set of MediaPipe landmarks.
(function (root) {
  'use strict';
  const clamp = (x, max) => Math.min(max, Math.max(-max,x));

  function classify(hand, aspect = 4/3, holding = '') {
    if (!hand || hand.length !== 21 || !hand.every(p => p && Number.isFinite(p.x) && Number.isFinite(p.y))) return '';
    const distance = (a,b) => Math.hypot((hand[a].x-hand[b].x)*aspect, hand[a].y-hand[b].y);
    const palm = Math.max(distance(0,9),distance(5,17));
    if (palm < .045) return '';
    // 用掌长或掌宽校准距离，横竖屏均使用实际视频宽高比。
    const shape = [5,9,13,17].map(i => {
      const reach = distance(i+3,0) - distance(i+1,0);
      const line = distance(i,i+3)/(distance(i,i+1)+distance(i+1,i+2)+distance(i+2,i+3)+1e-5);
      if (reach > .135*palm && line > .84) return 1;
      if (reach < .04*palm || line < .70) return -1;
      return 0;
    });
    const [index, middle, ring, little] = shape;
    if (shape.every(s => s === -1)) return 'fist';
    if (distance(4,8) < palm*(holding === 'pinch' ? .36 : .235) && distance(8,0) > palm*.78) return 'pinch';
    if (shape.every(s => s === 1)) return 'palm';
    if (index===1 && middle===1 && ring===-1 && little===-1 && distance(8,12)>.26*palm) return 'v';
    return '';
  }

  function create(onPose, onMove) {
    let active='', candidate='', since=0, prev=null, last=0;
    function reset() {
      if (active) onPose('');
      active=candidate=''; prev=null; since=last=0;
    }
    function sample(hand, t, aspect) {
      if (t-last>350) reset();
      last=t;
      const pose=classify(hand,aspect,active);
      if (pose!==candidate) {candidate=pose; since=t}
      if (active!==pose && t-since >= (pose ? 145 : 160)) {
        active=pose; prev=null; onPose(pose);
      }
      if (active==='pinch' && pose==='pinch') {
        const x=1-(hand[4].x+hand[8].x)*.5, y=(hand[4].y+hand[8].y)*.5;
        if (prev) {
          // Mirror motion to the viewer. Filter tremor, ignore jumps after tracking loss.
          const dx=x-prev.x, dy=y-prev.y;
          if (Math.hypot(dx,dy)<.23) {
            const mx=Math.abs(dx)>.004 ? dx*.52 : 0, my=Math.abs(dy)>.004 ? dy*.52 : 0;
            prev.x+=mx; prev.y+=my;
            if (mx || my) onMove(clamp(mx*6.8,.32),clamp(my*2.25,.12));
          } else prev={x,y};
        } else prev={x,y};
      } else prev=null;
      return active;
    }
    return {reset,sample};
  }
  const api={classify,create};
  if (typeof module!=='undefined') module.exports=api;
  else root.PelagiaGestures=api;
})(globalThis);

