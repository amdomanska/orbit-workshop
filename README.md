# Orbit's Accessibility Mission

A static workshop website, with no libraries, external services, or build process.

## Run locally

Open `index.html`, or run `python -m http.server 8000` from this directory and open `http://localhost:8000/`.

## GitHub Pages

Copy the contents of this folder into the root of a repository, then enable GitHub Pages from the repository's Settings > Pages (deploy from a branch, root folder). Send the resulting site link to Katie and test it on a pupil account before Friday.

## Station workflow

- Open the home page to select a station, or directly open `?station=a` or `?station=c` on a Chromebook.
- The station opens on a neutral title screen. Start Challenge reveals the activity.
- Finish Challenge removes the active activity DOM, stops playback and returns to the **same** station's title screen for the next group.
- Refreshing also returns to the title screen. There is no answer storage, no login and no tracking in the site itself.
- To change which station a Chromebook runs, remove `?station=...` from the address or use the original setup URL. The station view deliberately has no links to other stations.
- Physical stations B and D have optional title/activity screens. They do not require Chromebooks.

## Draft content to complete

- A: record and mix `assets/transmission.mp3`. Replace the placeholder visual and add final mission questions if desired. This skeleton does not supply the actual recording or captioned solution. The draft note disappears when the audio metadata has loaded.
- B: physical contrast experiment. Finalise the station instructions separately.
- C: working sample departures table. `on-time` and `cancelled` deliberately have extremely similar colours. The solution key is ORB02 and ORB04. Test on actual Chromebooks, and prepare an accessible version using symbols and text for the debrief. This version intentionally withholds the flight status from all participants; surrounding navigation and instructions are separate from that barrier.
- D: placeholder for a physical instructions/assembly activity; choose the final task before printing materials.

Edit the station templates in `index.html`, styling in `styles.css`, and station lifecycle in `script.js`. No deployment has been performed.
