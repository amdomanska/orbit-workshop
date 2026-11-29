'use strict';
const stations = {
  a: 'Lost in transmission',
  b: 'Navigating an alien planet',
  c: 'Intergalactic departures',
  d: 'Alien assembly mission'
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

function resetStation(moveFocus = false) {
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
  const audio = content.querySelector('audio[data-recording]');
  if (audio) {
    // Load only after Start. Hide the setup note once the recording plays.
    audio.addEventListener('loadedmetadata', () => {
      const note = content.querySelector('[data-audio-note]');
      if (note) note.hidden = true;
    });
    audio.src = audio.dataset.recording;
  }
  ready.hidden = true;
  activity.hidden = false;
  activeTitle.focus();
}

if (valid) {
  title.textContent = stations[station];
  activeTitle.textContent = stations[station];
  document.querySelector('#station-label').textContent = `Station ${station.toUpperCase()}`;
  document.querySelector('#active-label').textContent = `Station ${station.toUpperCase()}`;
  document.title = `${stations[station]} | Orbit's Accessibility Mission`;
  resetStation();
  start.addEventListener('click', startStation);
  finish.addEventListener('click', () => resetStation(true));
} else {
  setup.hidden = false;
}
