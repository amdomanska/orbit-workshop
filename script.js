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

function startStation() {
  if (!valid) return;
  const template = document.querySelector(`#challenge-${station}`);
  content.replaceChildren(template.content.cloneNode(true));
  if (station === 'a') cleanupActivity = window.mountTransmission(content, params);
  if (station === 'c') cleanupActivity = window.mountSpaceport(content, params);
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
