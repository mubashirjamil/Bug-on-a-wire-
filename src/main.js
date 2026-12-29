import './style.css';
import { StorageManager } from './game/storage.js';
import { AudioEngine3d } from './game3d/AudioEngine3d.js';
import { GameEngine3d } from './game3d/GameEngine3d.js';
import { UIController } from './game/UIController.js';

const container = document.getElementById('game-container');
const storage = new StorageManager();
const audio = new AudioEngine3d(storage.isMuted());

let engine = null;
const ui = new UIController(storage, audio, () => engine);

engine = new GameEngine3d(container, storage, audio, (type, data) => {
  ui.handleEvent(type, data);
});

const unlockAudio = () => audio.unlock();
window.addEventListener('pointerdown', unlockAudio, { once: true });
window.addEventListener('keydown', unlockAudio, { once: true });
