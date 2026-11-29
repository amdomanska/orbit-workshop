'use strict';
const stations = {
  a: 'Lost in Transmission',
  b: 'Mission to the Misty Planet',
  c: 'Intergalactic Departures',
  d: 'Lost in the Space Maze'
};

const params = new URLSearchParams(window.location.search);
const station = params.get('station');
const mode = params.get('mode');

const valid = Object.hasOwn(stations, station)
    && (station !== 'b' || mode === 'teacher');

const presenterStation = valid && mode === 'teacher';
const captionedReveal = station === 'a' && mode === 'reveal';
const presenterDashboard = !valid && mode === 'teacher';
const setup = document.querySelector('#setup');
const ready = document.querySelector('#ready');
const activity = document.querySelector('#activity');
const content = document.querySelector('#activity-content');
const title = document.querySelector('#station-title');
const activeTitle = document.querySelector('#activity-title');
const start = document.querySelector('#start');
const finish = document.querySelector('#finish');
if (station === 'b' && presenterStation) {
  finish.hidden = true;
}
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

// The navigation sits outside the challenge content so restarting a
// mission cannot remove it. It is never displayed in pupil mode.
if (presenterStation || captionedReveal || presenterDashboard) {
  const nav = document.querySelector('#presenter-nav');
  nav.hidden = false;
  const current = presenterDashboard ? 'dashboard' : station;
  nav.querySelector(`[data-presenter-page="${current}"]`).setAttribute('aria-current', 'page');
}

if (presenterDashboard) {
  document.querySelector('#presenter-dashboard').hidden = false;
  document.title = "Presenter dashboard | Orbit's Accessibility Mission";
} else if (valid) {
  const suffix = captionedReveal
      ? ' — captioned reveal'
      : presenterStation && station !== 'b'
          ? ' — presenter test'
          : '';  title.textContent = stations[station] + suffix;
  activeTitle.textContent = stations[station] + suffix;
  document.querySelector('#station-label').textContent = `Station ${station.toUpperCase()}`;
  document.querySelector('#active-label').textContent = `Station ${station.toUpperCase()}`;
  document.title = `${stations[station]} | Orbit's Accessibility Mission`;
  resetStation();
  start.addEventListener('click', startStation);
  finish.addEventListener('click', () => resetStation(true));
  // Presenter links open the demonstration directly, skipping the pupil title screen.
  if (presenterStation || captionedReveal) startStation();
} else {
  setup.hidden = false;
}
