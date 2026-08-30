export class AudioController {
  constructor() {
    this.ctx = null;
    this.isMuted = true;
    
    // Nodes
    this.masterGain = null;
    this.delayNode = null;
    this.filterNode = null;
    
    // Synth Voices (Generative Ambient Synth Pad)
    this.oscillators = [];
    this.lfo = null;
    this.lfoGain = null;
    
    // Notes for Cmaj9 / Am9 warm cinematic chord pad (in Hz)
    // F2, C3, E3, G3, B3, D4, E4
    this.padFrequencies = [87.31, 130.81, 164.81, 196.00, 246.94, 293.66, 329.63];
  }

  init() {
    if (this.ctx) return;
    
    // Initialize Audio Context on user click
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioContextClass();
    
    // Master Output Chain
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(0, this.ctx.currentTime); // Start silent
    
    // Delay effect node
    this.delayNode = this.ctx.createDelay(1.0);
    this.delayNode.delayTime.setValueAtTime(0.6, this.ctx.currentTime);
    
    const delayFeedback = this.ctx.createGain();
    delayFeedback.gain.setValueAtTime(0.4, this.ctx.currentTime);
    
    // Connect feedback loop
    this.delayNode.connect(delayFeedback);
    delayFeedback.connect(this.delayNode);
    
    // Lowpass filter node for warm, non-harsh tone
    this.filterNode = this.ctx.createBiquadFilter();
    this.filterNode.type = 'lowpass';
    this.filterNode.frequency.setValueAtTime(450, this.ctx.currentTime);
    this.filterNode.Q.setValueAtTime(1.0, this.ctx.currentTime);

    // Modulation (LFO to slowly sweep filter cutoff)
    this.lfo = this.ctx.createOscillator();
    this.lfo.type = 'sine';
    this.lfo.frequency.setValueAtTime(0.08, this.ctx.currentTime); // Very slow sweep (12 seconds)
    
    this.lfoGain = this.ctx.createGain();
    this.lfoGain.gain.setValueAtTime(180, this.ctx.currentTime); // Sweep range (450 +/- 180Hz)
    
    this.lfo.connect(this.lfoGain);
    this.lfoGain.connect(this.filterNode.frequency);
    this.lfo.start();

    // Assemble chain: Pad -> Filter -> Delay -> Master -> Output
    this.filterNode.connect(this.delayNode);
    this.delayNode.connect(this.masterGain);
    this.filterNode.connect(this.masterGain); // Mix dry + wet delay
    this.masterGain.connect(this.ctx.destination);

    // Boot up pad oscillators
    this.startAmbientPad();
  }

  startAmbientPad() {
    // Generate detuned triangle/sine oscillators to create a massive cinematic cloud
    this.padFrequencies.forEach((freq, index) => {
      const osc = this.ctx.createOscillator();
      osc.type = index % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      
      // Subtle micro-detuning to create chorus physical thickness
      osc.detune.setValueAtTime((Math.random() - 0.5) * 15, this.ctx.currentTime);
      
      const oscGain = this.ctx.createGain();
      // Lower volume for higher notes to balance spectrum
      const vol = 0.08 / (index + 1);
      oscGain.gain.setValueAtTime(vol, this.ctx.currentTime);
      
      osc.connect(oscGain);
      oscGain.connect(this.filterNode);
      osc.start();
      
      this.oscillators.push({ osc, oscGain });
    });
  }

  toggleMute() {
    this.init(); // Ensure initialized
    
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    
    const now = this.ctx.currentTime;
    if (this.isMuted) {
      // Unmute: Fade volume up slowly
      this.masterGain.gain.linearRampToValueAtTime(0.35, now + 2.5);
      this.isMuted = false;
    } else {
      // Mute: Fade volume down
      this.masterGain.gain.linearRampToValueAtTime(0, now + 1.2);
      this.isMuted = true;
    }
    return this.isMuted;
  }

  playChime(pitchMultiplier = 1.0) {
    if (this.isMuted || !this.ctx) return;
    
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();
    
    osc.type = 'sine';
    
    // Choose beautiful pentatonic crystal notes based on click pitch
    const scale = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50, 1174.66]; // C5, D5, E5, G5, A5, C6, D6
    const baseFreq = scale[Math.floor(Math.random() * scale.length)];
    osc.frequency.setValueAtTime(baseFreq * pitchMultiplier, now);
    
    // Slow crystal decay envelope
    gainNode.gain.setValueAtTime(0.08, now);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 2.5);
    
    osc.connect(gainNode);
    gainNode.connect(this.masterGain);
    osc.start();
    osc.stop(now + 3.0);
  }

  playClick() {
    if (this.isMuted || !this.ctx) return;
    
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1200, now);
    osc.frequency.exponentialRampToValueAtTime(300, now + 0.05);
    
    gainNode.gain.setValueAtTime(0.05, now);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    
    osc.connect(gainNode);
    gainNode.connect(this.masterGain);
    osc.start();
    osc.stop(now + 0.1);
  }

  playWhoosh() {
    if (this.isMuted || !this.ctx) return;
    
    const now = this.ctx.currentTime;
    const bufferSize = this.ctx.sampleRate * 0.4; // 400ms duration
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    
    // Populate with white noise
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    
    const noiseSource = this.ctx.createBufferSource();
    noiseSource.buffer = buffer;
    
    const noiseFilter = this.ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(100, now);
    // Sweep bandpass frequency upwards to simulate a swoosh
    noiseFilter.frequency.exponentialRampToValueAtTime(1500, now + 0.35);
    noiseFilter.Q.setValueAtTime(1.5, now);
    
    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.12, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
    
    noiseSource.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(this.masterGain);
    
    noiseSource.start();
    noiseSource.stop(now + 0.5);
  }
}
