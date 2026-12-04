'use strict';

// Shared play input. The ranch simulation remains in the main game script.
const stage = $('stage');
const management = $('management');
const movePad = $('movePad');
const lookPad = $('lookPad');
const contextButtons = new Map();
const cameraAim = { yaw: heading, pitch: 0 };
let orbitYaw = null;
let orbitPitch = 0;
let moveTouch = null;
let lookTouch = null;
let morningStep = -1;
let walked = 0;
let looked = 0;
let contextActions = [];
let lastNotice = s.log[0];
let hideNoticeAt = 0;
let gamepadFocus = false;
let gamepadButtons = [];

const learningTopics = new Set();
let offeredTopic, offerExpiry = 0, nextOffer = 0;
let lastMotion = 0;

function learningMode() {
  return ['minimal','balanced','intensive'].includes(s.learningMode) ? s.learningMode : 'balanced';
}

function unmastered(topic) {
  return lessons[topic]?.some((_,i)=>!academy().done[topic]?.includes(i));
}

function offerLearning(topic) {
  if(learningMode()!=='minimal'&&unmastered(topic))learningTopics.add(topic);
}

function updateLearning() {
  const button=$('practiceOffer'), mode=learningMode();
  const dateKey=[s.year,s.month,s.day].join('/');
  const daily=s.learningOffers?.day===dateKey?s.learningOffers:{day:dateKey,topics:[]};
  const idle=mode!=='minimal'&&morningStep<0&&!target&&!s.moving&&!unrollRun&&
    !moveTouch&&!lookTouch&&!keys.size&&clock-lastMotion>=1.5;
  if(offeredTopic&&(!unmastered(offeredTopic)||clock>offerExpiry||!idle))offeredTopic=null;
  if(idle&&!offeredTopic&&clock>=nextOffer&&daily.topics.length<(mode==='intensive'?5:2)){
    const topic=[...learningTopics].find(t=>unmastered(t)&&!daily.topics.includes(t));
    if(topic){
      offeredTopic=topic;offerExpiry=clock+8;nextOffer=clock+(mode==='intensive'?18:45);
      learningTopics.delete(topic);daily.topics.push(topic);s.learningOffers=daily;save();
    }
  }
  button.hidden=!offeredTopic||!idle;
  if(offeredTopic){
    const label='Practice '+offeredTopic;
    if(button.textContent!==label)button.textContent=label;
  }
}

$('learningMode').onchange=()=>{
  s.learningMode=$('learningMode').value;
  if(s.learningMode==='minimal'){learningTopics.clear();offeredTopic=null;}
  save();
};
$('practiceOffer').onclick=()=>{
  if(!offeredTopic)return;
  const topic=offeredTopic;
  offeredTopic=null;
  showLesson(topic);
};
$('recoverPlayer').onclick=()=>{
  showPlay();
  recoverPlayer();
};

function wrapAngle(angle) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

function clearPlayInput() {
  keys.clear();
  releaseMove();
  releaseLook();
  steeringRate = 0;
}

function releaseMove() {
  const pointer = moveTouch?.id;
  moveTouch = null;
  if (pointer !== undefined && movePad.hasPointerCapture(pointer)) movePad.releasePointerCapture(pointer);
  movePad.style.setProperty('--dx', '0px');
  movePad.style.setProperty('--dy', '0px');
}

function releaseLook() {
  const pointer = lookTouch?.id;
  lookTouch = null;
  if (pointer !== undefined && lookPad.hasPointerCapture(pointer)) lookPad.releasePointerCapture(pointer);
}

function playPaused() {
  return !drive3D || !management.hidden || !$('dialog').hidden || feedbackOpen();
}

function syncPlayLayers() {
  const blockingDialog = !$('dialog').hidden || feedbackOpen();
  stage.inert = !management.hidden || blockingDialog;
  management.inert = blockingDialog;
  if (blockingDialog) clearPlayInput();
}

function restorePlayFocus() {
  syncPlayLayers();
  if (!management.hidden) $('resume').focus();
  else if (!drive3D) $('backToPlay').focus();
  else focusGame();
}

function showPlay() {
  mapPreview = null;
  clearPlayInput();
  management.hidden = true;
  syncPlayLayers();
  stage.classList.remove('is-map');
  drive3D = true;
  driveCanvas.style.display = 'block';
  $('mapHud').hidden = true;
  $('playHud').hidden = false;
  gamepadFocus = false;
  updateMorning();
  focusGame();
}

function showMap() {
  clearPlayInput();
  drive3D = false;
  driveCanvas.style.display = 'none';
  zoom = 1;
  $('playHud').hidden = true;
  $('mapHud').hidden = false;
  stage.classList.add('is-map');
  if (target && !unrollRun && activeRoute?.goal !== target) setActiveRoute(target,driveProfile());
  updateMapRouteControls();
  draw();
  $('backToPlay').focus();
}

let mapPreview = null;

function previewMapRoute(goal) {
  if (unrollRun) return;
  const profile = driveProfile(true);
  mapPreview = { goal, path: destinationPlan(goal, profile), key: navigationKey(profile) };
  updateMapRouteControls();
  draw();
}

function updateMapRouteControls() {
  const planned = !!mapPreview?.path;
  const travelling = !!target && !unrollRun && !planned;
  $('startRoute').hidden = !planned;
  $('cancelRoute').hidden = !travelling;
  $('overview').hidden = planned || travelling;
  $('mapRouteStatus').textContent = mapPreview
    ? planned ? (mapPreview.goal.place?.name||(mapPreview.goal.equipment?'Parked equipment':'Route ready'))+'. Tap Go.' : 'No clear route. Try another spot or open the gate.'
    : unrollRun ? 'Finish unrolling hay before planning a route.'
      : travelling ? 'Route in progress. Tap to preview a new one.'
        : 'Tap a spot to plan a route.';
}

function drawMapRoute(ctx,scale) {
  const remaining = !drive3D && mapPreview ? mapPreview.path
    : activeRoute?.goal === target ? activeRoute?.path : null;
  if (!remaining?.length) return;
  const end = remaining[remaining.length-1];
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(s.x,s.y);
  for (const point of remaining) ctx.lineTo(point.x,point.y);
  ctx.strokeStyle = '#16342f';
  ctx.lineWidth = 8/scale;
  ctx.stroke();
  ctx.strokeStyle = '#8ff2dc';
  ctx.lineWidth = 4/scale;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(end.x,end.y,7/scale,0,Math.PI*2);
  ctx.fillStyle = '#8ff2dc';
  ctx.fill();
  ctx.strokeStyle = '#16342f';
  ctx.lineWidth = 2/scale;
  ctx.stroke();
  ctx.restore();
}

$('startRoute').onclick = () => {
  if (!mapPreview || unrollRun) return;
  const profile = driveProfile(true);
  if (mapPreview.key !== navigationKey(profile)) previewMapRoute(mapPreview.goal);
  if (!mapPreview.path) return;
  target = mapPreview.goal;
  setActiveRoute(target,profile,mapPreview.path);
  showPlay();
};

$('cancelRoute').onclick = () => {
  target = null;
  activeRoute = null;
  mapPreview = null;
  updateMapRouteControls();
  draw();
  $('backToPlay').focus();
};

function showManagement(tabName) {
  clearPlayInput();
  if (tabName) {
    choose(tabName);
    management.querySelector('details').open = true;
  }
  $('learningMode').value=learningMode();
  management.hidden = false;
  syncPlayLayers();
  $('resume').focus();
}

function dismissOverlay() {
  if (!$('dialog').hidden) {
    $('dialog').hidden = true;
    restorePlayFocus();
  } else if (!management.hidden || !drive3D) showPlay();
  else showManagement();
}

$('menu').onclick = () => showManagement();
$('resume').onclick = showPlay;
$('minimapButton').onclick = showMap;
$('backToPlay').onclick = showPlay;
$('centerView').onclick = () => { orbitYaw = null; orbitPitch = 0; };
$('replayMorning').onclick = () => { showPlay(); startMorning(); };
$('skipMorning').onclick = finishMorning;
$('morningNext').onclick = () => {
  if (morningStep === 2) {
    if (walk && parked) target = equipmentDestination(parked,tractorBody.length,tractorBody.width);
    else if (!life().mounted) target = mapDestination(127,432);
    updateMorning();
    focusGame();
  } else if (morningStep === 4) finishMorning();
};

// Existing management destinations use the same drive target as the overhead map.
let oldTarget;
management.addEventListener('click', () => { oldTarget = target; }, true);
management.addEventListener('click', () => {
  if (target && target !== oldTarget && $('dialog').hidden) showPlay();
});

function updateStick(e) {
  const box = movePad.getBoundingClientRect();
  const travel = box.width * .31;
  const x = (e.clientX - box.left - box.width / 2) / travel;
  const y = (e.clientY - box.top - box.height / 2) / travel;
  const length = Math.max(1, Math.hypot(x, y));
  moveTouch.x = x / length;
  moveTouch.y = y / length;
  movePad.style.setProperty('--dx', moveTouch.x * travel + 'px');
  movePad.style.setProperty('--dy', moveTouch.y * travel + 'px');
}

movePad.addEventListener('pointerdown', e => {
  if (playPaused() || moveTouch || e.button !== 0) return;
  e.preventDefault();
  // Keep the joystick's direction stable while a second thumb orbits the camera.
  moveTouch = { id: e.pointerId, yaw: cameraAim.yaw, x: 0, y: 0 };
  movePad.setPointerCapture(e.pointerId);
  updateStick(e);
});
movePad.addEventListener('pointermove', e => {
  if (moveTouch?.id === e.pointerId) updateStick(e);
});

function lookBy(yaw, pitch) {
  orbitYaw = wrapAngle((orbitYaw ?? cameraAim.yaw) + yaw);
  orbitPitch = clamp(orbitPitch + pitch, -.37, .34);
  if (morningStep === 1) looked += Math.abs(yaw);
}

lookPad.addEventListener('pointerdown', e => {
  if (playPaused() || lookTouch || e.button !== 0) return;
  e.preventDefault();
  lookTouch = { id: e.pointerId, x: e.clientX, y: e.clientY };
  lookPad.setPointerCapture(e.pointerId);
});
lookPad.addEventListener('pointermove', e => {
  if (lookTouch?.id !== e.pointerId) return;
  lookBy((e.clientX - lookTouch.x) * .009, (e.clientY - lookTouch.y) * .004);
  lookTouch.x = e.clientX;
  lookTouch.y = e.clientY;
});

for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  movePad.addEventListener(name, e => { if (moveTouch?.id === e.pointerId) releaseMove(); });
  lookPad.addEventListener(name, e => { if (lookTouch?.id === e.pointerId) releaseLook(); });
}
window.addEventListener('blur', clearPlayInput);
window.addEventListener('resize', clearPlayInput);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearPlayInput();
});
new MutationObserver(syncPlayLayers).observe($('dialog'), { attributes: true, attributeFilter: ['hidden'] });
document.addEventListener('DOMContentLoaded', () => {
  new MutationObserver(() => {
    syncPlayLayers();
    if (!feedbackOpen()) restorePlayFocus();
  }).observe($('feedbackOverlay'), { attributes: true, attributeFilter: ['hidden'] });
});

const movementKeys = new Set(['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'w', 'a', 's', 'd', 'q', 'r']);
const gameActions = {
  e: gateAction,
  g: callCattle,
  f: () => lifeAction('lifeMount'),
  c: () => lifeAction('lifeCall'),
  l: loadHay,
  u: deliver,
  m: cycleMethod,
  h: trailerToggle,
  v: () => $('centerView').click(),
};
window.addEventListener('keydown', e => {
  if (feedbackOpen() || e.target?.closest?.('input,textarea,select,[contenteditable=true]')) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const key = keyName(e);
  if (key === 'escape') {
    if (!e.repeat) dismissOverlay();
    e.preventDefault();
    return;
  }
  if (!$('dialog').hidden || !management.hidden) return;
  if (key === 't' && !e.repeat) {
    if (drive3D) showMap();
    else showPlay();
    e.preventDefault();
    return;
  }
  if (!drive3D) return;
  if (movementKeys.has(key)) {
    keys.add(key);
    e.preventDefault();
  } else if (Object.hasOwn(gameActions, key)) {
    if (!e.repeat) gameActions[key]();
    e.preventDefault();
  }
});
window.addEventListener('keyup', e => keys.delete(keyName(e)));
window.addEventListener('pagehide', save);

function selectControllerButton(delta) {
  const layer = !$('dialog').hidden ? $('dialog') : !management.hidden ? management : drive3D ? $('playHud') : $('mapHud');
  const buttons = [...layer.querySelectorAll('button:not(:disabled), summary')].filter(button => button.offsetWidth);
  if (!buttons.length) return;
  const current = buttons.indexOf(document.activeElement);
  const next = current < 0 ? (delta > 0 ? 0 : buttons.length - 1) : (current + delta + buttons.length) % buttons.length;
  buttons[next].focus();
  gamepadFocus = true;
}

function readController(dt) {
  let pad;
  try { pad = Array.from(navigator.getGamepads?.() || []).find(Boolean); } catch {}
  if (!pad) {
    gamepadButtons = [];
    if ($('padStatus').textContent !== 'Keyboard / touch') $('padStatus').textContent = 'Keyboard / touch';
    return [0, 0];
  }
  if ($('padStatus').textContent !== 'Controller connected') $('padStatus').textContent = 'Controller connected';
  const edge = index => pad.buttons[index]?.pressed && !gamepadButtons[index];
  const axis = index => Math.abs(pad.axes[index] || 0) > .2 ? pad.axes[index] : 0;
  if (!feedbackOpen()) {
    if (edge(9)) dismissOverlay();
    else if (edge(1)) {
      if (playPaused()) dismissOverlay();
      else { gamepadFocus = false; focusGame(); }
    } else {
      if (edge(12) || edge(14)) selectControllerButton(-1);
      if (edge(13) || edge(15)) selectControllerButton(1);
      if (edge(0)) {
        if (gamepadFocus || playPaused()) document.activeElement?.click();
        else if (contextActions.length) contextActions[0].run();
        else interact();
      }
      if (!playPaused()) {
        if (edge(4)) loadHay();
        if (edge(5)) deliver();
        if (edge(7)) callCattle();
        if (edge(3)) cycleMethod();
        if (edge(2)) lifeAction('lifeMount');
        if (axis(2) || axis(3)) lookBy(axis(2) * dt * 2.6, axis(3) * dt * 1.2);
      }
    }
  }
  gamepadButtons = pad.buttons.map(button => button.pressed);
  const movement = [axis(0), axis(1)];
  if (!playPaused() && movement.some(Boolean)) gamepadFocus = false;
  return movement;
}

function movePlayer(dt, pad) {
  const pressed = (...labels) => labels.some(key => keys.has(key));
  let x = Number(pressed('d', 'arrowright')) - Number(pressed('a', 'arrowleft')) + pad[0];
  let y = Number(pressed('s', 'arrowdown')) - Number(pressed('w', 'arrowup')) + pad[1];
  const stickActive = moveTouch && Math.hypot(moveTouch.x, moveTouch.y) > .12;
  if (stickActive || Math.abs(x) + Math.abs(y) > .05) {
    lastMotion=clock;
    target = null;
    activeRoute = null;
  }
  const profile=driveProfile(),oldHeading=heading;
  let speedLimit = Infinity;
  if (target) {
    steeringRate=0;
    const point=navigationWaypoint(dt,profile);
    x=y=0;
    if(point){
      const dx=point.x-s.x,dy=point.y-s.y,dist=Math.hypot(dx,dy);
      const angle=Math.atan2(dy,dx);
      heading+=clamp(wrapAngle(angle-heading),-dt*profile.turn,dt*profile.turn);
      const error=Math.abs(wrapAngle(angle-heading));
      if(dist>.01&&s.hitched&&!walk&&!life().mounted&&!unrollRun){
        // A moving drawbar lets the trailer follow a turn without folding at the hitch.
        x=Math.cos(heading);y=Math.sin(heading);
        speedLimit=Math.min(dist,dt*(error>.42?39:65));
      }else if(dist>.01&&(unrollRun||error<.42)){
        x=dx/dist;y=dy/dist;speedLimit=dist;
        if(!walk&&!unrollRun)speedLimit=Math.min(speedLimit,dt*(s.hitched?72:110));
      }
    }
  } else if (stickActive) {
    const yaw = moveTouch.yaw;
    x = -moveTouch.y * Math.cos(yaw) - moveTouch.x * Math.sin(yaw);
    y = -moveTouch.y * Math.sin(yaw) + moveTouch.x * Math.cos(yaw);
    const turnRate = profile.turn;
    heading += clamp(wrapAngle(Math.atan2(y, x) - heading), -dt * turnRate, dt * turnRate);
    if (!walk && Math.cos(Math.atan2(y, x) - heading) < .7) x = y = 0;
    steeringRate = 0;
  } else {
    const throttle = clamp(-y, -1, 1);
    const turnRate = walk ? 2.8 : life().mounted ? 2.2 : Math.min(1.8,profile.turn);
    steeringRate += (clamp(x, -1, 1) * turnRate - steeringRate) * (1 - Math.exp(-dt * 15));
    heading += steeringRate * dt;
    x = Math.cos(heading) * throttle;
    y = Math.sin(heading) * throttle;
  }
  heading = wrapAngle(heading);
  const speed = walk ? 65 : s.moving ? 105 : life().mounted ? 145 : 205 * (s.hitched ? .8 : 1);
  const distance = Math.min(speedLimit, speed * dt) / Math.max(1, Math.hypot(x, y));
  const ox = s.x;
  const oy = s.y;
  const nx = clamp(ox + x * distance, 15, worldW() - 15);
  const ny = clamp(oy + y * distance, 15, 585);
  const nextHeading=heading;
  heading=oldHeading;
  if(!rigStep(ox,oy,nx,ny,oldHeading,nextHeading,profile)){
    if(target&&s.hitched&&!walk&&!life().mounted){
      const roll=Math.min(distance,dt*34);
      rigStep(ox,oy,ox+Math.cos(oldHeading)*roll,oy+Math.sin(oldHeading)*roll,oldHeading,oldHeading,profile);
    }
    if(!target&&nx!==ox)rigStep(ox,oy,nx,oy,oldHeading,nextHeading,profile);
    if(!target&&ny!==oy)rigStep(s.x,s.y,s.x,ny,heading,nextHeading,profile);
    if(s.x===ox&&s.y===oy)rigStep(ox,oy,ox,oy,oldHeading,nextHeading,profile);
  }
  if (life().mounted) {
    life().horseX = s.x;
    life().horseY = s.y;
  }
  if (morningStep === 0) walked += Math.hypot(s.x - ox, s.y - oy);
  unrollStep(ox, oy, dt);
  rememberRecoveryPose();
}

function updateCamera(dt) {
  if (!playPaused()) {
    const turn = Number(keys.has('r')) - Number(keys.has('q'));
    if (turn) lookBy(turn * dt * 2.6, 0);
  }
  const blend = 1 - Math.exp(-dt * 12);
  cameraAim.yaw = wrapAngle(cameraAim.yaw + wrapAngle((orbitYaw ?? heading) - cameraAim.yaw) * blend);
  cameraAim.pitch += (orbitPitch - cameraAim.pitch) * blend;
}

const mini = $('minimap').getContext('2d');
function drawMinimap() {
  const { width, height } = mini.canvas;
  mini.drawImage(canvas, 0, 0, width, height);
  const x = (s.x - view.x) / view.w * width;
  const y = (s.y - view.y) / view.h * height;
  mini.fillStyle = '#ffe097';
  mini.strokeStyle = '#1b261d';
  mini.lineWidth = 2;
  mini.beginPath();
  mini.moveTo(x + Math.cos(heading) * 8, y + Math.sin(heading) * 8);
  for (const angle of [heading + 2.34, heading - 2.34]) {
    mini.lineTo(x + Math.cos(angle) * 5, y + Math.sin(angle) * 5);
  }
  mini.closePath();
  mini.fill();
  mini.stroke();
}

function nearbyActions() {
  const actions = [];
  const add = (key, label, run) => actions.push({ key, label, run });
  const gate = nearGate();
  const horse = life();
  const tractor = !walk && !horse.mounted;
  const pen = s.x >= 175 && s.x <= 300 && s.y >= 40 && s.y <= 174;
  const active = s.active;
  if (gate >= 0) add('gate', s.paddocks[gate].gate ? 'Close gate' : 'Open gate', gateAction);
  if (s.moving) {
    add('cattle', 'Settle cattle', callCattle);
  } else if (s.cows > 0 && !s.load && s.paddocks[active].gate && (gate === active || atPad() === active)) {
    add('cattle', 'Call cattle', callCattle);
  }
  if (unrollRun) add('stopUnroll', 'Stop unrolling', pauseUnroll);
  else if (tractor && !s.moving) {
    if (s.load > 0 && (inPasture() || pen)) add('unload', s.hayMethod === 'unroll' && !pen ? 'Unroll hay' : 'Unload hay', deliver);
    if (inShed() && baleCount() < capacity() && s.hay > 0) add('load', 'Load hay', loadHay);
    if (s.trailerOwned && (s.hitched ? inShed() : atTrailer() || inShed())) {
      add('trailer', s.hitched ? 'Park trailer' : 'Hitch trailer', trailerToggle);
    }
  }
  if (horse.mounted) add('horse', 'Get off horse', () => lifeAction('lifeMount'));
  else if (horse.horse && Math.hypot(s.x - horse.horseX, s.y - horse.horseY) < 35 && !unrollRun && !s.moving) {
    add('horse', 'Ride horse', () => lifeAction('lifeMount'));
  }
  if (walk && parked && Math.hypot(s.x - parked.x, s.y - parked.y) < 35) add('tractor', 'Get in tractor', toggleWalk);
  const place = near();
  if (!actions.length && Math.hypot(s.x-stablePlace.x,s.y-stablePlace.y)<45) add('place', 'Visit stable', () => showManagement('life'));
  if (place && !actions.length) add('place', 'Visit ' + place.name.toLowerCase(), () => showManagement(place.key));
  if (!actions.length && tractor && !s.moving && (morningStep < 0 || morningStep >= 4)) {
    add('tractor', 'Get off tractor', toggleWalk);
  }
  return actions.slice(0, 3);
}

for (const key of ['gate', 'cattle', 'stopUnroll', 'unload', 'load', 'trailer', 'horse', 'tractor', 'place']) {
  const button = document.createElement('button');
  button.hidden = true;
  let pressedLabel;
  button.onpointerdown = () => { pressedLabel = button.textContent; };
  button.onclick = event => {
    const action = nearbyActions().find(candidate => candidate.key === key);
    const label = event.detail ? pressedLabel : button.textContent;
    if (!playPaused() && action?.label === label) action.run();
    if (!playPaused()) focusGame();
  };
  contextButtons.set(key, button);
  $('contextActions').append(button);
}

function updatePlayHud(t) {
  if (playPaused()) {
    if (moveTouch || lookTouch) clearPlayInput();
    return;
  }
  contextActions = nearbyActions();
  for (const [key, button] of contextButtons) {
    const action = contextActions.find(candidate => candidate.key === key);
    button.hidden = !action;
    if (action && button.textContent !== action.label) button.textContent = action.label;
  }
  if (lastNotice !== s.log[0]) {
    lastNotice = s.log[0];
    hideNoticeAt = t + 4200;
    $('playNotice').textContent = lastNotice?.text || '';
  }
  $('playNotice').hidden = t > hideNoticeAt || !lastNotice;
  if (morningStep === 0 && walked >= 18) setMorningStep(1);
  if (morningStep === 1 && looked >= .48) setMorningStep(2);
  const driving = !walk && !life().mounted;
  if (morningStep === 2 && driving && inShed()) setMorningStep(s.load > 0 ? 4 : 3);
  if (morningStep === 3 && s.load > 0) setMorningStep(4);
  if (morningStep === 3 && (!driving || !inShed())) setMorningStep(2);
  if (morningStep === 2) updateMorning();
  updateLearning();
  const destination=target?.label||target?.place?.name||(target?.equipment?'Parked equipment':null);
  const placeNotice=$('placeNotice');
  const stableNearby=Math.hypot(s.x-stablePlace.x,s.y-stablePlace.y)<45;
  const location=destination?'Heading to '+destination:stableNearby?stablePlace.name:near()?.name;
  placeNotice.hidden=morningStep>=0||!location;
  if(location&&placeNotice.textContent!==location)placeNotice.textContent=location;
}

function startMorning() {
  walked = looked = 0;
  setMorningStep(0);
}

function finishMorning() {
  s.morningDone = true;
  setMorningStep(-1);
  save();
  focusGame();
}

function setMorningStep(step) {
  morningStep = step;
  updateMorning();
}

function updateMorning() {
  $('morning').hidden = morningStep < 0;
  if (morningStep < 0) return;
  const touchscreen = matchMedia('(pointer: coarse)').matches;
  const lines = [
    touchscreen ? 'Good morning! Push the Move stick to drive.' : 'Good morning! Use the arrow keys or left stick to drive.',
    touchscreen ? 'Drag the right side to look around.' : 'Drag the right side, press Q or R, or use the right stick to look around.',
    'Head to the hay shed to pick up breakfast for the cattle.',
    'Tap Load hay to pick up the bales.',
    'Hay is loaded! Take it to a pasture to feed the herd.',
  ];
  let instruction = lines[morningStep];
  let nextLabel = morningStep === 4 ? 'Let’s play' : 'Go to hay shed';
  let showNext = morningStep === 4 || (morningStep === 2 && !target);
  if (morningStep === 2 && life().mounted) {
    instruction = 'Get off your horse so you can take the tractor to the hay shed.';
    showNext = false;
  } else if (morningStep === 2 && walk) {
    const nearTractor = parked && Math.hypot(s.x - parked.x, s.y - parked.y) < 35;
    instruction = nearTractor ? 'Tap Get in tractor.' : 'Head back to your tractor to pick up the hay.';
    nextLabel = 'Go to tractor';
    showNext = !!parked && !nearTractor && !target;
  }
  const message = $('morningInstruction');
  if (message.textContent !== instruction) message.textContent = instruction;
  const next = $('morningNext');
  next.hidden = !showNext;
  if (next.textContent !== nextLabel) next.textContent = nextLabel;
}

render();
showPlay();
if (!s.morningDone && !s.moving) startMorning();
auctionEvents();
requestAnimationFrame(tick);
