/* 环境音：不加载任何音频文件，全部用 WebAudio 现场合成。
   低频底噪 + 一层风声 + 隔十几秒一声磬。默认关闭，只在用户手势后启动。 */

let ctx = null;
let master = null;
let bellTimer = 0;
let running = false;

const NOTES = [523.25, 587.33, 659.25, 783.99, 880];

function build() {
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) throw new Error('no-webaudio');
  ctx = new Ctor();
  master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);

  // 低频底噪
  const drone = ctx.createGain();
  drone.gain.value = 0.55;
  drone.connect(master);

  [
    [55, 0.6],
    [82.5, 0.22],
    [110, 0.12]
  ].forEach(([freq, level], index) => {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.value = level * 0.07;
    osc.connect(gain);
    gain.connect(drone);

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.025 + index * 0.014;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 1.6;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.detune);
    lfo.start();
    osc.start();
  });

  // 风声：一段褐噪声循环
  const seconds = 4;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.015 * white) / 1.015;
    data[i] = last * 3.2;
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = 380;
  lowpass.Q.value = 0.6;
  const noiseGain = ctx.createGain();
  noiseGain.gain.value = 0.16;
  noise.connect(lowpass);
  lowpass.connect(noiseGain);
  noiseGain.connect(master);
  noise.start();

  // 呼吸：让风声缓慢起伏
  const breath = ctx.createOscillator();
  breath.frequency.value = 0.06;
  const breathGain = ctx.createGain();
  breathGain.gain.value = 0.06;
  breath.connect(breathGain);
  breathGain.connect(noiseGain.gain);
  breath.start();
}

function playBell() {
  const freq = NOTES[Math.floor(Math.random() * NOTES.length)];
  const now = ctx.currentTime;
  [1, 2.01, 3.02].forEach((multiple, index) => {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq * multiple;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.13 / (index + 1), now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.4 - index * 0.7);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + 3.6);
  });
}

function scheduleBell() {
  window.clearTimeout(bellTimer);
  const wait = 9000 + Math.random() * 13000;
  bellTimer = window.setTimeout(() => {
    if (!running) return;
    playBell();
    scheduleBell();
  }, wait);
}

export function start() {
  try {
    if (!ctx) build();
    if (ctx.state === 'suspended') ctx.resume();
  } catch (err) {
    return;
  }
  running = true;
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.setTargetAtTime(0.5, ctx.currentTime, 1.4);
  scheduleBell();
}

export function stop() {
  if (!ctx) return;
  running = false;
  window.clearTimeout(bellTimer);
  master.gain.setTargetAtTime(0, ctx.currentTime, 0.35);
}

export function ambientError() {
  return !(window.AudioContext || window.webkitAudioContext);
}
