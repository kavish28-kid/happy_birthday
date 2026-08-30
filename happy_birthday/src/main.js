import './style.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CONFIG } from './config.js';
import { ThreeController } from './three-controller.js';
import { AudioController } from './audio-controller.js';

// Register GSAP ScrollTrigger
gsap.registerPlugin(ScrollTrigger);

class App {
  constructor() {
    this.three = new ThreeController();
    this.audio = new AudioController();
    this.currentWishIndex = 0;
    this.isMachineCalculating = false;
    this.activeHoveredStar = null;
  }

  init() {
    // Populate text content from configuration
    this.populateStaticContent();

    // Start 3D environment
    const canvasContainer = document.getElementById('canvas-container');
    this.three.init(canvasContainer);

    // Boot up loader progress
    this.runLoader();

    // Bind event handlers
    this.bindEvents();
    
    // Setup scroll animations
    this.setupScrollAnimations();
    
    // Custom cursor setup
    this.setupCustomCursor();
  }

  populateStaticContent() {
    // Current date override
    document.getElementById('meta-date').innerText = CONFIG.BIRTHDAY_DATE.toUpperCase();

    // Hero Text
    document.getElementById('hero-line1').innerText = CONFIG.HERO.line1;
    document.getElementById('hero-line2').innerText = CONFIG.HERO.line2;
    document.getElementById('hero-line3').innerText = CONFIG.HERO.line3;
    document.getElementById('hero-birthday').innerText = CONFIG.HERO.line4.toUpperCase();
    document.getElementById('hero-sub').innerText = CONFIG.HERO.subtitle;
    
    // First Reveal Text
    document.getElementById('rev-1').innerText = CONFIG.REVEAL.line1;
    document.getElementById('rev-2').innerText = CONFIG.REVEAL.line2;
    document.getElementById('rev-3').innerText = CONFIG.REVEAL.line3;
    document.getElementById('rev-4').innerText = CONFIG.REVEAL.line4;
    document.getElementById('rev-main').innerText = CONFIG.REVEAL.main;
    document.getElementById('rev-sub').innerText = CONFIG.REVEAL.sub;

    // 365 Section
    document.getElementById('title-365').innerText = CONFIG.SCENE_365.heading;
    document.getElementById('desc-365').innerText = CONFIG.SCENE_365.subheading;
    document.getElementById('footer-365').innerText = CONFIG.SCENE_365.footer;

    // Populate Quote Gallery panels dynamically
    const quotesContainer = document.getElementById('quotes-container');
    if (quotesContainer) {
      quotesContainer.innerHTML = '';
      CONFIG.QUOTES.forEach((quote, index) => {
        const panel = document.createElement('div');
        panel.className = 'quote-panel';
        panel.id = `quote-${index}`;
        
        const isLeft = index % 2 === 0;
        const topOffset = 5 + index * 26; // Spaced out vertically along scroll height
        panel.style.top = `${topOffset}vh`;
        if (isLeft) {
          panel.style.left = `${(index % 3) * 8}%`;
        } else {
          panel.style.right = `${(index % 3) * 8}%`;
        }
        
        panel.innerHTML = `
          <p class="quote-text">“${quote}”</p>
          <span class="quote-author">— PERSPECTIVE_00${index + 1}</span>
        `;
        quotesContainer.appendChild(panel);
      });
    }

    // NEET Chapter
    document.getElementById('neet-intro').innerText = CONFIG.NEET.intro;
    document.getElementById('nl-0').innerText = CONFIG.NEET.labels[0];
    document.getElementById('nl-1').innerText = CONFIG.NEET.labels[1];
    document.getElementById('nl-2').innerText = CONFIG.NEET.labels[2];
    document.querySelector('#neet-empathy p').innerText = CONFIG.NEET.empathy;
    document.querySelector('#neet-truth p').innerText = CONFIG.NEET.truth;
    document.getElementById('nh-0').innerText = CONFIG.NEET.highlight1;
    document.getElementById('nh-1').innerText = CONFIG.NEET.highlight2;
    document.getElementById('nh-2').innerText = CONFIG.NEET.highlight3;
    
    const neetPatienceContainer = document.getElementById('neet-patience');
    CONFIG.NEET.patience.forEach(text => {
      const p = document.createElement('p');
      p.className = 'cinematic-body';
      p.innerText = text;
      neetPatienceContainer.appendChild(p);
    });
    document.querySelector('#neet-outro p').innerText = CONFIG.NEET.outro;

    // Future Doors
    document.getElementById('fut-heading').innerText = CONFIG.FUTURE.heading;
    document.getElementById('fut-subheading').innerText = CONFIG.FUTURE.subheading;
    document.getElementById('fut-footer').innerText = CONFIG.FUTURE.footer;
    document.querySelectorAll('.future-door').forEach((door, index) => {
      door.querySelector('.door-label').innerText = CONFIG.FUTURE.doors[index];
    });

    // Machine
    document.getElementById('mac-title').innerText = CONFIG.MACHINE.title;
    document.getElementById('mac-sub').innerText = CONFIG.MACHINE.subtitle;
    document.getElementById('mach-btn').innerText = CONFIG.MACHINE.buttonText;

    // Oracle
    document.getElementById('ora-title').innerText = CONFIG.ORACLE.title;

    // Friendship Archive Grid
    const archGrid = document.getElementById('arch-grid');
    CONFIG.ARCHIVE.forEach(file => {
      const card = document.createElement('div');
      card.className = 'archive-card';
      card.dataset.fileId = file.id;
      card.innerHTML = `
        <span class="archive-id">${file.id}</span>
        <h3 class="archive-title">${file.title}</h3>
        <p class="cinematic-body" style="font-size: 0.75rem;">DECRYPTION_READY</p>
      `;
      archGrid.appendChild(card);
    });

    // Final message block
    const finalBlock = document.getElementById('final-block');
    CONFIG.FINAL.paragraphs.forEach(text => {
      const p = document.createElement('div');
      p.className = 'final-paragraph';
      p.innerText = text;
      finalBlock.appendChild(p);
    });
    const high = document.createElement('h2');
    high.className = 'final-highlight glow-text-coral';
    high.innerText = CONFIG.FINAL.highlight;
    finalBlock.appendChild(high);

    // Secret ending text
    document.getElementById('sec-0').innerText = CONFIG.SECRET.paragraphs[0];
    document.getElementById('sec-1').innerText = CONFIG.SECRET.paragraphs[1];
    document.getElementById('sec-2').innerText = CONFIG.SECRET.paragraphs[2];
    document.getElementById('sec-3').innerText = CONFIG.SECRET.closing;
    document.getElementById('sec-sig').innerText = CONFIG.SECRET.author;
  }

  runLoader() {
    let progress = 0;
    const progressBar = document.getElementById('progress-bar');
    const logs = [
      document.getElementById('log-0'),
      document.getElementById('log-1'),
      document.getElementById('log-2'),
      document.getElementById('log-3'),
      document.getElementById('log-4'),
      document.getElementById('log-5'),
      document.getElementById('log-6')
    ];

    // Fade in first loader log
    logs[0].classList.add('active', 'current');

    const interval = setInterval(() => {
      progress += 1;
      progressBar.style.width = `${progress}%`;

      // Update system logs at sequential progress points
      if (progress === 15) this.cycleLoaderLog(logs, 0, 1);
      if (progress === 35) this.cycleLoaderLog(logs, 1, 2);
      if (progress === 55) this.cycleLoaderLog(logs, 2, 3);
      if (progress === 70) this.cycleLoaderLog(logs, 3, 4);
      if (progress === 85) this.cycleLoaderLog(logs, 4, 5);
      if (progress === 95) this.cycleLoaderLog(logs, 5, 6);

      if (progress >= 100) {
        clearInterval(interval);
        setTimeout(() => {
          // Slide loader away smoothly
          gsap.to('#loader-overlay', {
            yPercent: -100,
            duration: 1.2,
            ease: 'power4.inOut',
            onComplete: () => {
              document.getElementById('loader-overlay').style.display = 'none';
              // Animate Hero typography reveals
              this.revealHero();
            }
          });
        }, 600);
      }
    }, 45); // Takes approx 4.5 seconds to feel immersive
  }

  cycleLoaderLog(logs, prevIdx, nextIdx) {
    logs[prevIdx].classList.remove('current');
    logs[nextIdx].classList.add('active', 'current');
  }

  revealHero() {
    const tl = gsap.timeline();
    tl.to('#hero-line1', { opacity: 1, y: 0, duration: 1.0, ease: 'power3.out' })
      .to('#hero-line2', { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out' }, '-=0.5')
      .to('#hero-line3', { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out' }, '-=0.5')
      .to('#hero-birthday', { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out' }, '-=0.4')
      .to('#hero-sub', { opacity: 0.7, y: 0, duration: 0.8, ease: 'power3.out' }, '-=0.3')
      .to('#enter-btn', { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out' }, '-=0.4');
  }

  bindEvents() {
    // Sound Toggle
    const audioBtn = document.getElementById('audio-toggle');
    audioBtn.addEventListener('click', () => {
      const isMuted = this.audio.toggleMute();
      audioBtn.innerText = `SOUND [${isMuted ? 'OFF' : 'ON'}]`;
    });

    // Enter Button (Hero -> Next Scene)
    document.getElementById('enter-btn').addEventListener('click', () => {
      this.audio.playWhoosh();
      
      // Fast camera push animation handled by scrolling down
      const targetSec = document.getElementById('scene-reveal');
      targetSec.scrollIntoView({ behavior: 'smooth' });
    });

    // 365 Point Field Hover & Clicks
    window.addEventListener('mousemove', (e) => {
      const rayResult = this.three.raycast(e.clientX, e.clientY);
      
      if (rayResult && rayResult.type === 'star') {
        const star = rayResult.mesh;
        if (this.activeHoveredStar !== star) {
          this.activeHoveredStar = star;
          // Apply hover material glow
          if (!star.userData.isActive) {
            star.material = star.userData.hoveredMaterial;
            document.body.style.cursor = 'pointer';
          }
        }
      } else {
        if (this.activeHoveredStar) {
          // Revert material
          if (!this.activeHoveredStar.userData.isActive) {
            this.activeHoveredStar.material = this.activeHoveredStar.userData.inactiveMaterial;
          }
          this.activeHoveredStar = null;
          document.body.style.cursor = 'default';
        }
      }
    });

    window.addEventListener('click', (e) => {
      // Don't click star if clicking a button
      if (e.target.tagName === 'BUTTON' || e.target.closest('.archive-card') || e.target.closest('#arch-drawer')) return;

      const rayResult = this.three.raycast(e.clientX, e.clientY);

      if (rayResult) {
        if (rayResult.type === 'star') {
          const star = rayResult.mesh;
          
          this.audio.playChime(1.2);
          star.userData.isActive = true;
          star.material = star.userData.activeMaterial;
          star.scale.setScalar(2.0);

          // Get random phrase from config
          const phrases = CONFIG.SCENE_365.phrases;
          const randomPhrase = phrases[star.userData.index % phrases.length];
          
          // Display bubble
          const bubble = document.getElementById('phrase-bubble');
          bubble.innerText = randomPhrase;
          bubble.style.opacity = 1;

          // Float bubble to cursor position
          bubble.style.left = `${e.clientX}px`;
          bubble.style.top = `${e.clientY - 40}px`;

          // Fade out bubble after delay
          gsap.killTweensOf('#phrase-bubble');
          gsap.to('#phrase-bubble', {
            opacity: 0,
            delay: 1.8,
            duration: 0.5
          });
        } else if (rayResult.type === 'oracle') {
          this.triggerOracle();
        }
      }
    });

    // Oracle click
    document.getElementById('ora-circle').addEventListener('click', () => {
      this.triggerOracle();
    });

    // Serious Machine Calculation
    document.getElementById('mach-btn').addEventListener('click', () => {
      if (this.isMachineCalculating) return;
      this.isMachineCalculating = true;
      this.audio.playClick();
      
      const screen = document.getElementById('mach-screen');
      const results = CONFIG.MACHINE.results;
      
      let count = 0;
      const tick = setInterval(() => {
        count += 7;
        if (count > 100) count = 100;
        screen.innerText = `CALCULATING... ${count}%`;
        this.audio.playClick();
        
        if (count >= 100) {
          clearInterval(tick);
          setTimeout(() => {
            const finalResult = results[Math.floor(Math.random() * results.length)];
            screen.innerText = finalResult.toUpperCase();
            this.audio.playWhoosh();
            this.isMachineCalculating = false;
          }, 400);
        }
      }, 70);
    });

    // Friendship Archive Drawer
    document.getElementById('arch-grid').addEventListener('click', (e) => {
      const card = e.target.closest('.archive-card');
      if (!card) return;
      
      const fileId = card.dataset.fileId;
      const fileData = CONFIG.ARCHIVE.find(f => f.id === fileId);
      if (!fileData) return;

      this.audio.playClick();
      
      // Populate drawer
      document.getElementById('drawer-file-id').innerText = fileData.id;
      document.getElementById('drawer-file-title').innerText = fileData.title;
      document.getElementById('drawer-file-body').innerText = fileData.content;

      // Slide in drawer
      document.getElementById('arch-drawer').classList.add('active');
    });

    document.getElementById('drawer-close-btn').addEventListener('click', () => {
      this.audio.playClick();
      document.getElementById('arch-drawer').classList.remove('active');
    });

    // Future Doors trigger click
    document.querySelectorAll('.future-door').forEach(door => {
      door.addEventListener('click', () => {
        this.audio.playWhoosh();
        // Create expanding particle splash
        this.three.triggerCelebration();
      });
    });

    // Stars clicks in scene-wishes
    document.getElementById('scene-wishes').addEventListener('click', (e) => {
      if (e.target.tagName === 'BUTTON') return;
      
      // Trigger cosmetic background firework
      this.three.triggerCelebration();
      
      // Play sound
      this.audio.playChime(0.85);

      // Reveal next wish
      const wishText = document.getElementById('wish-txt');
      wishText.classList.remove('active');

      setTimeout(() => {
        const wish = CONFIG.WISHES[this.currentWishIndex];
        wishText.innerText = wish;
        wishText.classList.add('active');
        
        this.currentWishIndex = (this.currentWishIndex + 1) % CONFIG.WISHES.length;
      }, 200);
    });

    // Secret button click
    document.getElementById('secret-btn').addEventListener('click', () => {
      this.audio.playWhoosh();
      this.triggerSecretEnding();
    });
  }

  triggerOracle() {
    this.audio.playChime(1.0);
    
    // Spin circle
    gsap.to('#ora-circle', {
      rotation: '+=360',
      duration: 1.0,
      ease: 'power2.inOut'
    });

    const msgElement = document.getElementById('ora-msg');
    msgElement.style.opacity = 0;

    setTimeout(() => {
      const compliments = CONFIG.ORACLE.compliments;
      const randomComp = compliments[Math.floor(Math.random() * compliments.length)];
      msgElement.innerText = randomComp;
      msgElement.style.opacity = 1;
    }, 300);
  }

  triggerSecretEnding() {
    const overlay = document.getElementById('secret-overlay');
    overlay.classList.add('active');
    
    const lines = [
      document.getElementById('sec-0'),
      document.getElementById('sec-1'),
      document.getElementById('sec-2'),
      document.getElementById('sec-3'),
      document.getElementById('sec-sig')
    ];

    const tl = gsap.timeline();
    lines.forEach((line, index) => {
      tl.to(line, {
        opacity: index === 3 ? 1.0 : 0.8,
        y: 0,
        duration: 1.2,
        ease: 'power2.out',
        onStart: () => {
          if (index < 4) this.audio.playChime(0.7 + index * 0.1);
        }
      }, `+=${index === 0 ? 0.5 : 1.5}`);
    });
  }

  setupScrollAnimations() {
    // Map HTML Section triggers to ThreeJS coordinate indices
    const sectionsMap = [
      { id: '#scene-hero', index: 4 },
      { id: '#scene-reveal', index: 5 },
      { id: '#scene-365', index: 7 },
      { id: '#scene-quotes', index: 8 },
      { id: '#scene-neet', index: 9 },
      { id: '#scene-future', index: 10 },
      { id: '#scene-machine', index: 11 },
      { id: '#scene-oracle', index: 12 },
      { id: '#scene-archive', index: 13 },
      { id: '#scene-quiet', index: 14 },
      { id: '#scene-wishes', index: 15 },
      { id: '#scene-final', index: 17 },
      { id: '#scene-celebration', index: 18 },
      { id: '#scene-ending', index: 19 }
    ];

    sectionsMap.forEach(sec => {
      const el = document.querySelector(sec.id);
      if (!el) return;

      ScrollTrigger.create({
        trigger: el,
        start: 'top bottom',
        end: 'bottom top',
        scrub: true,
        onUpdate: (self) => {
          // Report active scroll percentage to 3D engine for interpolations
          this.three.setScrollProgress(self.progress, sec.index);
        },
        onToggle: (self) => {
          if (self.isActive) {
            this.three.setSection(sec.index);
            
            // Custom page triggers inside scroll checkpoints
            if (sec.id === '#scene-quiet') {
              this.animateQuietSection();
            }
          }
        }
      });
    });

    // First Reveal - Fades lines sequentially on scroll
    gsap.timeline({
      scrollTrigger: {
        trigger: '#scene-reveal',
        start: 'top center',
        end: 'bottom center',
        scrub: true
      }
    })
    .fromTo('#rev-1', { opacity: 0, y: 15 }, { opacity: 0.6, y: 0 })
    .fromTo('#rev-2', { opacity: 0, y: 15 }, { opacity: 0.6, y: 0 }, '+=0.2')
    .fromTo('#rev-3', { opacity: 0, y: 15 }, { opacity: 0.6, y: 0 }, '+=0.2')
    .fromTo('#rev-4', { opacity: 0, y: 15 }, { opacity: 0.6, y: 0 }, '+=0.2')
    .fromTo('#rev-main', { opacity: 0, scale: 0.95 }, { opacity: 1, scale: 1, className: 'reveal-text glow-text-copper' })
    .fromTo('#rev-sub', { opacity: 0 }, { opacity: 0.5 });

    // Quote Gallery Panels - crossfade parallax sliding
    CONFIG.QUOTES.forEach((_, idx) => {
      const id = `#quote-${idx}`;
      gsap.to(id, {
        scrollTrigger: {
          trigger: '#scene-quotes',
          start: `${idx * (85 / CONFIG.QUOTES.length)}% center`,
          end: `${(idx + 1) * (85 / CONFIG.QUOTES.length)}% center`,
          scrub: true,
          onToggle: (self) => {
            const el = document.querySelector(id);
            if (el) {
              if (self.isActive) {
                el.classList.add('active');
                this.audio.playClick();
              } else {
                el.classList.remove('active');
              }
            }
          }
        },
        y: -50,
        ease: 'none'
      });
    });

    // NEET Section Step Scroll
    gsap.timeline({
      scrollTrigger: {
        trigger: '#scene-neet',
        start: 'top center',
        end: 'bottom center',
        scrub: true
      }
    })
    .to('#neet-1', { opacity: 0.7, y: 0 })
    .to('#neet-labels', { opacity: 0.8, y: 0 }, '+=0.2')
    .to('#neet-empathy', { opacity: 0.7, y: 0 }, '+=0.2')
    .to('#neet-truth', { opacity: 0.8, y: 0 }, '+=0.2')
    .to('#nh-0', { opacity: 1, y: 0, className: 'reveal-text glow-text-coral' }, '+=0.3')
    .to('#nh-1', { opacity: 0.6, y: 0 }, '+=0.1')
    .to('#nh-2', { opacity: 1, y: 0, className: 'reveal-text glow-text-coral' }, '+=0.1')
    .to('#neet-patience p', { opacity: 0.7, y: 0, stagger: 0.25 })
    .to('#neet-outro', { opacity: 1, y: 0 });

    // Interlude Transition (Scene 16)
    ScrollTrigger.create({
      trigger: '#scene-final',
      start: 'top bottom',
      end: 'top center',
      onEnter: () => {
        // Run interlude pause overlay
        this.runInterludeTransition();
      }
    });

    // Final Message Scroll Reveals
    gsap.timeline({
      scrollTrigger: {
        trigger: '#scene-final',
        start: 'top center',
        end: 'bottom center',
        scrub: true
      }
    })
    .to('.final-paragraph', { opacity: 0.8, y: 0, stagger: 0.3 })
    .to('.final-highlight', { opacity: 1, y: 0, className: 'final-highlight glow-text-coral' });

    // Celebration sequence reveals (Scene 18)
    const celTimeline = gsap.timeline({
      scrollTrigger: {
        trigger: '#scene-celebration',
        start: 'top center',
        end: 'bottom center',
        scrub: true,
        onEnter: () => {
          this.audio.playWhoosh();
          // Loop firework bursts
          this.fireworksInterval = setInterval(() => {
            this.three.triggerCelebration();
          }, 900);
        },
        onLeaveBack: () => {
          clearInterval(this.fireworksInterval);
        },
        onLeave: () => {
          clearInterval(this.fireworksInterval);
        }
      }
    });

    // Pop the happy birthday words
    ['#cel-1', '#cel-2', '#cel-3', '#cel-4'].forEach((id, index) => {
      celTimeline.to(id, {
        display: 'block',
        opacity: 1,
        duration: 0.5,
        onStart: () => {
          this.audio.playChime(0.8 + index * 0.15);
        }
      });
    });
    celTimeline.to('#cel-meta', { opacity: 0.7, y: 0 });
  }

  animateQuietSection() {
    const paragraphs = document.querySelectorAll('#quiet-block p');
    paragraphs.forEach((p, idx) => {
      setTimeout(() => {
        p.classList.add('active');
        if (idx === 5) this.audio.playChime(0.8);
      }, idx * 1200);
    });
  }

  runInterludeTransition() {
    const overlay = document.getElementById('scene-transition-overlay');
    const txt1 = document.getElementById('inter-txt');
    const txt2 = document.getElementById('inter-txt-2');

    // Fade overlay in
    gsap.timeline()
      .to(overlay, { opacity: 1, duration: 1.0 })
      .to(txt1, { opacity: 0.7, duration: 0.8 })
      .to(txt2, { opacity: 0.7, duration: 0.8 }, '+=1.0')
      .to([txt1, txt2], { opacity: 0, duration: 0.6, delay: 1.5 })
      .to(overlay, { opacity: 0, duration: 1.0 });
  }

  setupCustomCursor() {
    const dot = document.getElementById('cursor-dot');
    const ring = document.getElementById('cursor-ring');

    if (!dot || !ring) return;

    window.addEventListener('mousemove', (e) => {
      // Position dot instantly
      gsap.to(dot, { x: e.clientX, y: e.clientY, duration: 0 });
      
      // Ring follows with light interpolation
      gsap.to(ring, { x: e.clientX, y: e.clientY, duration: 0.15 });
    });

    // Expand cursor ring on hovers
    const interactiveSelectors = 'button, a, .archive-card, .future-door, .oracle-circle';
    document.addEventListener('mouseover', (e) => {
      if (e.target.closest(interactiveSelectors)) {
        gsap.to(ring, { scale: 1.6, borderColor: 'var(--accent-chartreuse)', backgroundColor: 'rgba(187, 242, 62, 0.05)', duration: 0.3 });
        gsap.to(dot, { scale: 0.5, backgroundColor: 'var(--accent-chartreuse)', duration: 0.3 });
      }
    });

    document.addEventListener('mouseout', (e) => {
      if (e.target.closest(interactiveSelectors)) {
        gsap.to(ring, { scale: 1.0, borderColor: 'rgba(250, 246, 238, 0.15)', backgroundColor: 'transparent', duration: 0.3 });
        gsap.to(dot, { scale: 1.0, backgroundColor: 'var(--color-text-ivory)', duration: 0.3 });
      }
    });
  }
}

// Start Application on DOM Load
window.addEventListener('DOMContentLoaded', () => {
  const app = new App();
  app.init();
});
