'use strict';

const {ipcRenderer} = require('electron');

window.addEventListener('DOMContentLoaded', () => {
  const menu = document.querySelector('#menu .deployment-options') || document.getElementById('menu');
  if (!menu) return;
  const exit = document.createElement('button');
  exit.id = 'steamDeckExit';
  exit.type = 'button';
  exit.textContent = 'EXIT GAME';
  exit.addEventListener('click', () => ipcRenderer.send('preview:quit'));
  menu.append(exit);
}, {once: true});
