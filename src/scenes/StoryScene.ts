import Phaser from 'phaser'

export class StoryScene extends Phaser.Scene {
  constructor() {
    super({ key: 'StoryScene' })
  }

  create(): void {
    const style = document.createElement('style')
    style.textContent = `
      #story-screen {
        position: fixed; inset: 0; z-index: 100; color: #fff;
        background: #100806; font-family: monospace; overflow: hidden;
      }
      #story-image {
        position: absolute; inset: 0; width: 100%; height: 100%;
        object-fit: cover; object-position: center; opacity: .48;
      }
      #story-screen::after {
        content: ''; position: absolute; inset: 0; pointer-events: none;
        background: linear-gradient(90deg, rgba(0,0,0,.92), rgba(0,0,0,.55), rgba(0,0,0,.2));
      }
      #story-content {
        position: relative; z-index: 1; height: 100%; box-sizing: border-box;
        display: flex; flex-direction: column; padding: 1rem;
      }
      #story-controls { display: flex; gap: .75rem; }
      .story-button {
        font: inherit; color: #ffdd88; background: #201610;
        border: 1px solid #ffdd88; padding: .6rem 1rem; cursor: pointer;
      }
      #story-window {
        flex: 1; overflow: auto; width: min(100%, 42rem);
        margin: 0 auto; mask-image: linear-gradient(transparent, black 8%, black 92%, transparent);
      }
      #story-text {
        color: #ffedc5; font-size: clamp(1rem, 2.4vw, 1.35rem);
        line-height: 1.65; white-space: pre-wrap; text-align: center;
        animation: story-roll 100s linear infinite; margin: 0; padding: 1rem;
      }
      #story-text.paused { animation-play-state: paused; }
      @keyframes story-roll {
        from { transform: translateY(80vh); }
        to { transform: translateY(-100%); }
      }
      @media (prefers-reduced-motion: reduce) {
        #story-text { animation: none; }
        #story-pause { display: none; }
      }
    `
    const overlay = document.createElement('section')
    overlay.id = 'story-screen'
    overlay.setAttribute('aria-label', 'The legend of Digon the Dragon')
    overlay.innerHTML = `
      <img id="story-image" src="assets/images/BigRedDragonHistory.png" alt="">
      <div id="story-content">
        <div id="story-controls">
          <button class="story-button" id="story-back">Back</button>
          <button class="story-button" id="story-pause">Pause</button>
        </div>
        <div id="story-window" tabindex="0">
          <p id="story-text">Loading story...</p>
        </div>
      </div>
    `
    document.head.appendChild(style)
    document.body.appendChild(overlay)
    const abort = new AbortController()
    const text = overlay.querySelector<HTMLElement>('#story-text')!
    const pause = overlay.querySelector<HTMLButtonElement>('#story-pause')!
    pause.addEventListener('click', () => {
      const paused = text.classList.toggle('paused')
      pause.textContent = paused ? 'Resume' : 'Pause'
      pause.setAttribute('aria-pressed', String(paused))
    })
    overlay.querySelector<HTMLButtonElement>('#story-back')!.addEventListener('click', () => {
      this.scene.start('IntroScene')
    })
    void fetch('assets/history/reddragonhistory.md', { signal: abort.signal })
      .then(response => {
        if (!response.ok) throw new Error(`Story request failed (${response.status})`)
        return response.text()
      })
      .then(story => { text.textContent = story })
      .catch(error => {
        if (abort.signal.aborted) return
        console.error('[StoryScene] Unable to load story', error)
        text.style.animation = 'none'
        text.textContent = 'Unable to load the story. Please return to the menu and try again.'
      })
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      abort.abort()
      overlay.remove()
      style.remove()
    })
  }
}
