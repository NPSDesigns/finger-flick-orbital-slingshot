(() => {
  'use strict';
  const endpoint = typeof window.ORBITAL_ANALYTICS_ENDPOINT === 'string' ? window.ORBITAL_ANALYTICS_ENDPOINT.replace(/\/$/, '') : '';
  const configured = /^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(endpoint);
  const preferenceKey = 'orbital.analytics.disabled';
  let optedOut = false;
  try { optedOut = localStorage.getItem(preferenceKey) === '1'; } catch (_) {}
  const privacySignal = navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';
  let enabled = configured && !optedOut && !privacySignal, visitStarted = false, queue = new Map(), seconds = 0, current = null;
  const device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'non-touch';
  const keyFor = (name, mode='all', level=0, reason='') => JSON.stringify([name,mode,level,reason,device]);
  function event(name, mode='all', level=0, reason='', value=0) {
    if (!enabled) return;
    const key = keyFor(name,mode,level,reason);
    const old=queue.get(key) || {event:name,mode,level,reason,device,count:0,value:0};
    old.count++; old.value += Math.max(0, Math.round(value)); queue.set(key,old);
    if (queue.size >= 30) flush();
  }
  function flush() {
    if (!enabled || !configured || !queue.size) return;
    const rows = Array.from(queue.values()); queue = new Map();
    // Best effort: never retry an ambiguous write (could double-count).
    fetch(endpoint+'/collect',{method:'POST',headers:{'Content-Type':'text/plain'},credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,body:JSON.stringify({rows})}).catch(()=>{});
  }
  function clockOut() {
    if (current && seconds >= 1) {
      const n=Math.floor(seconds); seconds-=n;
      event('play_seconds',current.mode,current.level,'',n);
    }
  }
  function end(reason) {
    clockOut();
    if(current && !current.won) event('level_exit',current.mode,current.level,reason);
    current=null; seconds=0;
  }
  window.OrbitalAnalytics = {
    configured,
    privacySignal,
    get enabled(){return enabled;},
    enable(value){enabled=!!value && configured && !privacySignal; try { if(enabled) localStorage.removeItem(preferenceKey); else localStorage.setItem(preferenceKey,'1'); } catch (_) {} if (!enabled){queue.clear(); current=null; seconds=0;}},
    run(mode){if(!enabled)return; end('switch'); if(!visitStarted){event('play_visit'); visitStarted=true;} event('run_start',mode); flush();},
    level(mode,level){if(!enabled)return; end('switch');current={mode,level,won:false};event('level_start',mode,level);},
    shot(){if(current&&!current.won)event('shot',current.mode,current.level);},
    fail(reason){if(current&&!current.won)event('miss',current.mode,current.level,reason);},
    restart(){if(!current)return;const {mode,level}=current;end('restart');this.level(mode,level);},
    win(shots,stars,score){if(!current||current.won)return; clockOut();current.won=true;event('level_win',current.mode,current.level,'',shots);event('stars',current.mode,current.level,'',stars);event('score',current.mode,current.level,'',score);flush();},
    campaignComplete(){event('campaign_complete','campaign');flush();},
    gameOver(){end('gameover');event('gameover','endless');flush();},
    exit(reason){end(reason);flush();},
    tick(dt){if(enabled&&current&&!current.won&&!document.hidden){seconds+=Math.min(dt,0.1);if(seconds>=15)clockOut();}},
    flush(){clockOut();flush();}
  };
  setInterval(()=>window.OrbitalAnalytics.flush(),10000);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)window.OrbitalAnalytics.flush();});
  window.addEventListener('pagehide',e=>{if(e.persisted)window.OrbitalAnalytics.flush();else window.OrbitalAnalytics.exit('page_exit');});
})();
