'use strict';
const stations = {
  a: 'Lost in transmission',
  b: 'Navigating an alien planet',
  c: 'Intergalactic departures',
  d: 'Lost in the space maze'
};
const params = new URLSearchParams(window.location.search);
const station = params.get('station');
const valid = Object.hasOwn(stations, station);
const setup = document.querySelector('#setup');
const ready = document.querySelector('#ready');
const activity = document.querySelector('#activity');
const content = document.querySelector('#activity-content');
const title = document.querySelector('#station-title');
const activeTitle = document.querySelector('#activity-title');
const start = document.querySelector('#start');
const finish = document.querySelector('#finish');

let cleanupActivity = null;

function resetStation(moveFocus = false) {
  if (cleanupActivity) { cleanupActivity(); cleanupActivity = null; }
  content.querySelectorAll('audio, video').forEach(media => {
    media.pause();
    media.removeAttribute('src');
    media.load();
  });
  // Discard the old activity DOM, including any typed answers or media state.
  content.replaceChildren();
  activity.hidden = true;
  ready.hidden = false;
  if (moveFocus) title.focus();
}

function mountDepartures(root, params) {
  const board = root.querySelector('[data-departures]');
  const presenter = params.get('mode') === 'teacher';
  const settings = root.querySelector('[data-vision-settings]');
  const panel = root.querySelector('[data-departures-presenter]');
  const pupilSelect = root.querySelector('[data-pupil-vision]');
  const presenterSelect = root.querySelector('[data-presenter-vision]');
  const statuses = {
    'on-time': { label: 'On time', symbol: '✓' },
    cancelled: { label: 'Cancelled', symbol: '×' },
    delayed: { label: 'Delayed', symbol: '◷' }
  };
  const cells = root.querySelectorAll('[data-flight-status]');

  function setVision(requested) {
    const mode = requested === 'human' || (presenter && requested === 'accessible') ? requested : 'alien';
    board.dataset.vision = mode;
    cells.forEach(cell => {
      const dot = cell.querySelector('.status');
      cell.querySelector('.status-description')?.remove();
      if (mode === 'accessible') {
        dot.removeAttribute('role');
        dot.removeAttribute('aria-label');
        dot.setAttribute('aria-hidden', 'true');
        const { label, symbol } = statuses[cell.dataset.flightStatus];
        const description = document.createElement('span');
        description.className = 'status-description';
        const icon = document.createElement('span');
        icon.className = 'status-symbol';
        icon.setAttribute('aria-hidden', 'true');
        icon.textContent = symbol;
        description.append(icon, document.createTextNode(label));
        cell.append(description);
      } else {
        dot.removeAttribute('aria-hidden');
        dot.setAttribute('role', 'img');
        dot.setAttribute('aria-label', 'Colour indicator');
      }
    });
  }

  // The pupil interface has only two modes. The third is presenter-only.
  // Remove unused controls from the live DOM, rather than merely hiding them.
  if (presenter) {
    settings.remove();
    panel.hidden = false;
    presenterSelect.addEventListener('change', () => setVision(presenterSelect.value));
  } else {
    panel.remove();
    pupilSelect.addEventListener('change', () => setVision(pupilSelect.value));
  }
  setVision('alien');
}

function startStation() {
  if (!valid) return;
  const template = document.querySelector(`#challenge-${station}`);
  content.replaceChildren(template.content.cloneNode(true));
  if (station === 'a') cleanupActivity = window.mountTransmission(content, params);
  if (station === 'c') mountDepartures(content, params);
  if (station === 'd') window.mountMaze(content, params);
  ready.hidden = true;
  activity.hidden = false;
  activeTitle.focus();
}

if (valid) {
  const suffix = station === 'a' && params.get('mode') === 'reveal' ? ' — captioned reveal' : (station === 'a' || station === 'c' || station === 'd') && params.get('mode') === 'teacher' ? ' — presenter test' : '';
  title.textContent = stations[station] + suffix;
  activeTitle.textContent = stations[station] + suffix;
  document.querySelector('#station-label').textContent = `Station ${station.toUpperCase()}`;
  document.querySelector('#active-label').textContent = `Station ${station.toUpperCase()}`;
  document.title = `${stations[station]} | Orbit's Accessibility Mission`;
  resetStation();
  start.addEventListener('click', startStation);
  finish.addEventListener('click', () => resetStation(true));
} else {
  setup.hidden = false;
}
