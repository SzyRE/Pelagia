(() => {
  'use strict';
  const T = window.PelagiaI18n;
  const t = (k, v) => T ? T.t(k, v) : k;
  const el = id => document.getElementById(id);
  const scene = window.pelagia, box = el('hands'), tab = el('handTab'), live = el('handLive');
  const cam = el('camera'), demo = el('demo'), help = el('handHelp'), status = el('handStatus');
  const camLabel = cam.querySelector('span');
  const hints = [...box.querySelectorAll('[data-pose]')];
  const names = {palm:'status.scatter', fist:'status.gather', pinch:'status.rotate', v:'status.starfall'};
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  const ctx = el('skeleton').getContext('2d');
  const neutral=[[46,78],[35,68],[23,60],[15,51],[8,40],[32,43],[29,30],[26,20],[23,10],
    [45,40],[45,25],[45,13],[45,3],[56,43],[59,28],[61,18],[62,9],[66,48],[71,37],[75,30],[78,23]];
  // Match the guide to the active example, keeping mock poses separate from live landmarks.
  function example(name) {
    const p=neutral.map(pair=>pair.slice());
    if (name==='fist' || name==='v'){
      for(let i=name==='v'?13:5; i<20; i+=4){
        const [a,b]=p[i];
        p[i+1]=[a,b-11]; p[i+2]=[a-2,b-2]; p[i+3]=[a-4,b+8];
      }
      p.splice(1,4,[29,69],[22,57],[31,51],[44,53]);
    }
    if(name==='pinch')p.splice(1,8,[32,69],[20,59],[15,47],[14,35],[32,43],[31,25],[21,22],[15,33]);
    return p;
  }
  function draw(hand, exampleName) {
    ctx.clearRect(0,0,188,168);
    const p=hand ? hand.map(l=>[1-l.x,l.y*video.videoHeight/video.videoWidth]) : example(exampleName);
    const x=p.map(v=>v[0]), y=p.map(v=>v[1]), left=Math.min(...x), top=Math.min(...y);
    const w=Math.max(...x)-left,h=Math.max(...y)-top,s=Math.min(155/(w||1),143/(h||1));
    const pts=p.map(([a,b])=>[94+(a-left-w/2)*s,84+(b-top-h/2)*s]);
    ctx.strokeStyle=hand?'#6cf8ff':'#68beed99'; ctx.lineWidth=2; ctx.beginPath();
    for(const chain of [[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[17,0]]) {
      ctx.moveTo(...pts[chain[0]]);
      chain.slice(1).forEach(i=>ctx.lineTo(...pts[i]));
    }
    ctx.stroke();ctx.fillStyle=hand?'#cefaff':'#81ceeb';
    pts.forEach(([a,b],i)=>{ctx.beginPath();ctx.arc(a,b,i%4?2.7:4,0,Math.PI*2);ctx.fill()});
  }
  let mode='', stream, worker, generation=0, timer, raf, turn, lastFrame, busy=false;
  let sayKey='status.off', sayVars=null, helpKey='help.default';
  const toggle=open=>tab.setAttribute('aria-expanded',String(open));
  tab.onclick=()=>toggle(tab.getAttribute('aria-expanded')!=='true');
  document.addEventListener('pointerdown',e=>{if(!box.contains(e.target)&&!tab.contains(e.target))toggle(false)});
  document.addEventListener('keydown',e=>{if(e.code==='Escape')toggle(false)});
  function renderStatus() {
    const text=t(sayKey,sayVars);
    if (status.textContent!==text) status.textContent=text;
    live.hidden=!mode;
    if (mode) {
      const label=(mode==='demo'?t('status.demo'):t('status.cam'))+' · '+text+' ×';
      if(live.textContent!==label)live.textContent=label;
    }
  }
  function say(key, vars) {
    sayKey=key; sayVars=vars||null;
    renderStatus();
  }
  function setHelp(key) {
    helpKey=key;
    help.textContent=t(key);
  }
  function renderButtons() {
    camLabel.textContent=t(mode==='camera'?'gesture.cameraStop':'gesture.camera');
    demo.textContent=t(mode==='demo'?'gesture.demoStop':'gesture.demo');
  }
  function pose(name) {
    hints.forEach(b=>b.classList.toggle('active',b.dataset.pose===name));
    if(!name) return;
    say(names[name]);
    if (name==='fist') scene.gather();
    if (name==='palm') scene.scatter();
    if (name==='v') scene.burst();
  }
  const tracker=PelagiaGestures.create(pose,scene.rotate);
  function stop(message='help.default') {
    generation++;mode='';delete box.dataset.mode;
    clearTimeout(timer);cancelAnimationFrame(raf);cancelAnimationFrame(turn);
    if(worker)worker.terminate();worker=null;
    if(stream)stream.getTracks().forEach(t2=>t2.stop());
    stream=null;video.pause();video.srcObject=null;
    tracker.reset();busy=false;pose('');draw(null);
    say('status.off');setHelp(message);renderButtons();
  }
  live.onclick=()=>stop();
  function fail(key) {stop(key);toggle(true)}
  function startTracking(id) {
    const w=new Worker('worker.js'); worker=w;
    let next=0;
    lastFrame=-1;
    const timeout=()=>fail('err.tracking');
    timer=setTimeout(timeout,20000);
    const loop=async t2=>{
      if(id!==generation)return;
      raf=requestAnimationFrame(loop);
      if(t2<next || busy || video.readyState<2 || lastFrame===video.currentTime)return;
      busy=true;next=t2+50;lastFrame=video.currentTime;
      try {
        const frame=await createImageBitmap(video);
        if(id!==generation){frame.close();return}
        w.postMessage({frame,t:t2},[frame]);
      } catch {if(id===generation)timeout()}
    };
    w.onerror=()=>{if(id===generation)timeout()};
    w.onmessage=({data})=>{
      if(id!==generation)return;
      clearTimeout(timer);
      if(data.type==='error'){console.warn(data.message);timeout();return}
      timer=setTimeout(timeout,8500);
      if(data.type==='ready'){
        say('status.showHand');setHelp('help.face');
        toggle(false);raf=requestAnimationFrame(loop);return;
      }
      busy=false;
      const active=tracker.sample(data.hand,data.t,video.videoWidth/video.videoHeight);
      draw(data.hand);
      say(data.hand?(active?names[active]:'status.hold'):'status.showHand');
    };
    w.postMessage({type:'init'});
  }
  cam.onclick=async()=>{
    if(mode==='camera'){stop();return}
    stop();
    if(!navigator.mediaDevices?.getUserMedia || !window.Worker || !window.createImageBitmap) {
      fail('err.unsupported');return;
    }
    const id=generation;
    mode=box.dataset.mode='camera';say('status.starting');renderButtons();
    setHelp('help.allow');
    try {
      const input=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480},facingMode:'user'},audio:false});
      if(id!==generation){input.getTracks().forEach(t2=>t2.stop());return}
      stream=input;video.srcObject=input;
      input.getVideoTracks()[0].onended=()=>{if(id===generation)fail('err.disconnected')};
      await video.play();
      if(id!==generation)return;
      setHelp('help.loading');
      startTracking(id);
    } catch (e) {
      if(id!==generation)return;
      const reason=e&&e.name;
      if(reason==='NotAllowedError' && window.chrome && window.chrome.webview) {
        try{window.chrome.webview.postMessage('camera-settings')}catch{}
      }
      fail(reason==='NotAllowedError'?'err.blocked'
        :reason==='NotFoundError'||reason==='OverconstrainedError'?'err.noCamera'
        :reason==='NotReadableError'?'err.busy'
        :reason==='SecurityError'?'err.unavailable'
        :'err.noFeed');
    }
  };
  function preview(name) {
    cancelAnimationFrame(turn);
    pose(name);draw(null,name);
    if(name==='pinch'){
      let last=performance.now(),end=last+2600;
      function move(t2){
        scene.rotate(Math.max(0,Math.min(t2-last,50))*.00082,0);
        last=t2;if(t2<end)turn=requestAnimationFrame(move);
      }
      turn=requestAnimationFrame(move);
    }
  }
  for(const b of hints)b.onclick=()=>{
    stop();toggle(false);preview(b.dataset.pose);
    setHelp('help.hint');
    timer=setTimeout(()=>{pose('');draw(null);say('status.off');setHelp('help.default')},2700);
  };
  demo.onclick=()=>{
    if(mode==='demo'){stop();return}
    stop();mode=box.dataset.mode='demo';renderButtons();
    setHelp('help.demo');toggle(false);
    const steps=[['fist',4600],['pinch',3000],['v',3500],['palm',3600]];
    function step(){
      if(!steps.length){stop();return}
      const [name,ms]=steps.shift();preview(name);timer=setTimeout(step,ms);
    }
    step();
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  window.addEventListener('pagehide',()=>stop());
  window.addEventListener('pelagia-pause',()=>stop());
  if(T) T.onChange(()=>{renderStatus();renderButtons();help.textContent=t(helpKey)});
  stop();
})();
