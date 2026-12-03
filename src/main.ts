import './style.css'
import Phaser from 'phaser'
import { bootstrapRegistries } from './registry/bootstrap'
import { IntroScene } from './scenes/IntroScene'
import { StoryScene } from './scenes/StoryScene'
import { InstructionsScene } from './scenes/InstructionsScene'
import { LoginScene } from './scenes/LoginScene'
import { LoadingScene } from './scenes/LoadingScene'
import { GameScene } from './scenes/GameScene'
import { HudScene } from './scenes/HudScene'
import { DialogScene } from './scenes/DialogScene'
import { InventoryScene } from './scenes/InventoryScene'
import { CraftScene } from './scenes/CraftScene'
import { DecorScene } from './scenes/DecorScene'
import { ShopScene } from './scenes/ShopScene'
import { StorageScene } from './scenes/StorageScene'
import { VendorScene } from './scenes/VendorScene'
import { DeathScene } from './scenes/DeathScene'
import { PauseScene } from './scenes/PauseScene'
import { LevelUpScene } from './scenes/LevelUpScene'
import { StatsScene } from './scenes/StatsScene'
import { QuestScene } from './scenes/QuestScene'
import { BackofficeScene } from './scenes/BackofficeScene'

async function main(): Promise<void> {
  await bootstrapRegistries()

  new Phaser.Game({
    parent: 'game',
    width: 640,
    height: 360,
    pixelArt: true,
    backgroundColor: '#000000',
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: [IntroScene, StoryScene, InstructionsScene, LoginScene, LoadingScene, GameScene, HudScene, DialogScene, InventoryScene, CraftScene, DecorScene, ShopScene, StorageScene, VendorScene, DeathScene, PauseScene, LevelUpScene, StatsScene, QuestScene, BackofficeScene],
  })
}

main().catch(error => {
  console.error(error)
  const status = document.getElementById('startup-wait')
  if (status) status.textContent = 'Unable to start the game. Please reload and try again.'
})
