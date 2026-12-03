/**
 * IntroScene — title screen shown once on first page load.
 * Background: layered red-dragon artwork parallax. Game title: DIGON.
 * Buttons: Play → LoginScene, How to Play → InstructionsScene.
 */
import Phaser from 'phaser'

export class IntroScene extends Phaser.Scene {
  private _ambientSound: Phaser.Sound.BaseSound | null = null

  constructor() {
    super({ key: 'IntroScene' })
  }

  preload(): void {
    this.load.audio('intro_ambient', 'assets/music/Ambient 1.mp3')
  }

  create(): void {
    const style = document.createElement('style')
    style.id = 'intro-style'
    style.textContent = `
      #intro-overlay {
        position: fixed; inset: 0; z-index: 100;
        display: flex; align-items: center; justify-content: center;
        overflow: hidden; background: #0a110e;
        font-family: monospace;
      }
      .intro-background { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
      .intro-landscape, .intro-mist, .intro-motes {
        position: absolute; inset: -10vmax;
        will-change: transform;
        animation: intro-drift 96s ease-in-out infinite;
      }
      .intro-landscape { background: url('assets/images/BigRedDragonHistory.png') 32% center / cover no-repeat; }
      .intro-mist {
        background:
          radial-gradient(ellipse at 25% 35%, rgba(166,201,158,.18), transparent 55%),
          radial-gradient(ellipse at 75% 65%, rgba(208,187,115,.14), transparent 50%);
        animation-duration: 72s; animation-direction: reverse;
      }
      .intro-motes {
        background:
          radial-gradient(circle, rgba(255,221,136,.4) 1px, transparent 2px) 0 0 / 173px 137px,
          radial-gradient(circle, rgba(213,236,202,.3) 1px, transparent 2px) 47px 83px / 281px 223px;
        animation-duration: 48s;
      }
      .intro-background::after {
        content: ''; position: absolute; inset: 0;
        background:
          linear-gradient(rgba(0,0,0,.5), rgba(0,0,0,.75)),
          radial-gradient(ellipse, transparent 35%, rgba(0,0,0,.35));
      }
      @keyframes intro-drift {
        0%, 100% { transform: translate3d(-4vmax, -3vmax, 0); }
        12.5% { transform: translate3d(0, -4vmax, 0); }
        25% { transform: translate3d(4vmax, -3vmax, 0); }
        37.5% { transform: translate3d(5vmax, 0, 0); }
        50% { transform: translate3d(3vmax, 4vmax, 0); }
        62.5% { transform: translate3d(0, 5vmax, 0); }
        75% { transform: translate3d(-4vmax, 3vmax, 0); }
        87.5% { transform: translate3d(-5vmax, 0, 0); }
      }
      @media (prefers-reduced-motion: reduce) {
        .intro-landscape, .intro-mist, .intro-motes { animation: none; will-change: auto; }
      }
      .intro-box {
        position: relative; text-align: center; color: #fff;
        display: flex; flex-direction: column; align-items: center; gap: 1rem;
      }
      .intro-title {
        font-size: clamp(1.5rem, 12vw, 25rem);
        letter-spacing: .55em;
        white-space: nowrap;
        color: #ffdd88; margin: 0;
        text-shadow: 0 0 30px rgba(255,200,60,.6), 0 2px 4px rgba(0,0,0,.9);
      }
      .intro-tagline { font-size: .95rem; color: #aaa; margin: 0; letter-spacing: .12em; }
      .intro-buttons { display: flex; flex-direction: column; gap: .75rem; margin-top: .5rem; }
      .intro-btn {
        font-family: monospace; font-size: 1.1rem; padding: .55rem 2.8rem;
        background: transparent; border: 1px solid rgba(255,255,255,.45);
        color: #fff; cursor: pointer; letter-spacing: .15em; text-transform: uppercase;
        transition: background .15s, border-color .15s;
      }
      .intro-btn:hover { background: rgba(255,255,255,.12); border-color: #fff; }
      .intro-btn.primary { border-color: #ffdd88; color: #ffdd88; }
      .intro-btn.primary:hover { background: rgba(255,221,136,.15); }
    `
    document.head.appendChild(style)

    const overlay = document.createElement('div')
    overlay.id = 'intro-overlay'
    overlay.innerHTML = `
      <div class="intro-background" aria-hidden="true">
        <div class="intro-landscape"></div>
        <div class="intro-mist"></div>
        <div class="intro-motes"></div>
      </div>
      <div class="intro-box">
        <h1 class="intro-title">DIGON</h1>
        <p class="intro-tagline">A shared world awaits</p>
        <div class="intro-buttons">
          <button class="intro-btn primary" id="intro-play-btn">Play</button>
          <button class="intro-btn" id="intro-story-btn">Story</button>
          <button class="intro-btn" id="intro-help-btn">How to Play</button>
        </div>
      </div>
    `
    document.body.appendChild(overlay)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      overlay.remove()
      style.remove()
      this._ambientSound?.destroy()
      this._ambientSound = null
    })
    document.getElementById('startup-wait')?.remove()

    this._ambientSound = this.sound.add('intro_ambient', { loop: true, volume: 0.4 })
    this._ambientSound.play()

    document.getElementById('intro-play-btn')!.addEventListener('click', () => {
      this._ambientSound?.stop()
      overlay.remove(); style.remove()
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen({ navigationUI: 'hide' })
      }
      this.scene.start('LoginScene')
    })
    document.getElementById('intro-help-btn')!.addEventListener('click', () => {
      this._ambientSound?.stop()
      overlay.remove(); style.remove()
      this.scene.start('InstructionsScene')
    })
    document.getElementById('intro-story-btn')!.addEventListener('click', () => {
      this._ambientSound?.stop()
      this.scene.start('StoryScene')
    })
  }
}
