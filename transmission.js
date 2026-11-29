'use strict';
// Two Web Audio buffers share a clock. This keeps both tracks in sync on replay and seek.
window.mountTransmission = function mountTransmission(root, params) {
    const $ = sel => root.querySelector(sel);
    const mode = params.get('mode');
    const presenter = mode === 'teacher' || mode === 'reveal';
    const play = $('[data-play]'), replay = $('[data-replay]'), seek = $('[data-seek]');
    const volume = $('[data-volume]'), status = $('[data-status]'), retry = $('[data-retry]');
    const screen = $('[data-screen]'), caption = $('[data-caption]'), wave = $('[data-wave]');
    const voiceInput = $('[data-voice]'), noiseInput = $('[data-noise]'), captionsInput = $('[data-captions]');
    const captionStatus = $('[data-caption-status]');
    const value = (key, fallback) => {
        const raw = params.get(key);
        if (raw === null || raw.trim() === '') return fallback;
        const n = Number(raw);
        return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : fallback;
    };
    voiceInput.value = value('voice', 80);
    noiseInput.value = value('noise', 55);
    let captionsOn = mode === 'reveal';
    captionsInput.checked = captionsOn;
    $('[data-mixer]').hidden = !presenter;
    const bars = Array.from({length: 42}, (_, i) => {
        const e = document.createElement('i');
        e.style.setProperty('--h', `${12 + Math.round(Math.abs(Math.sin(i * 1.77) * Math.cos(i * .24)) * 75)}%`);
        e.style.setProperty('--delay', `${-(i * .073) % 1.1}s`);
        wave.append(e);
        return e;
    });
    let context, voiceBuffer, noiseBuffer, voiceGain, noiseGain, master, analyser, sources = [], duration = 0;
    let offset = 0, startedAt = 0, playing = false, busy = false, disposed = false, frame = 0, cues = [],
        captionText = '';
    let captionPromise, loadPromise, generation = 0;
    let seeking = false, resumeAfterSeek = false;
    const controller = new AbortController();
    const fmt = n => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`;

    function current() {
        return Math.min(duration, playing ? offset + Math.max(0, context.currentTime - startedAt) : offset);
    }

    function setStatus(s) {
        if (!disposed) status.textContent = s;
    }

    function stopSources() {
        for (const s of sources) {
            try {
                s.stop();
            } catch {
            }
            s.disconnect();
        }
        sources = [];
    }

    function syncGains() {
        const v = Number(voiceInput.value) / 100, n = Number(noiseInput.value) / 100;
        $('[data-voice-value]').textContent = `${voiceInput.value}%`;
        $('[data-noise-value]').textContent = `${noiseInput.value}%`;
        if (context && master) {
            voiceGain.gain.setTargetAtTime(v, context.currentTime, .015);
            noiseGain.gain.setTargetAtTime(n, context.currentTime, .015);
            // Preserve the relative balance while limiting peak summation, even at maximum settings.
            master.gain.setTargetAtTime(Number(volume.value) / 100 / Math.max(1, v + n), context.currentTime, .015);
        }
        const link = reveal => {
            const url = new URL(location.href);
            url.search = '';
            url.searchParams.set('station', 'a');
            url.searchParams.set('voice', voiceInput.value);
            url.searchParams.set('noise', noiseInput.value);
            if (reveal) url.searchParams.set('mode', 'reveal');
            return url;
        };
        $('[data-pupil-link]').href = link(false);
        $('[data-reveal-link]').href = link(true);
    }

    function parseVtt(text) {
        const stamp = s => s.split(':').reduce((a, b) => a * 60 + Number(b), 0);
        return text.replace(/\r/g, '').split(/\n\s*\n/).flatMap(block => {
            const lines = block.split('\n');
            const i = lines.findIndex(line => line.includes('-->'));
            if (i < 0) return [];
            const [a, b] = lines[i].split('-->').map(x => x.trim().split(/\s+/)[0]);
            return [{start: stamp(a), end: stamp(b), text: lines.slice(i + 1).join('\n')}];
        }).filter(c => Number.isFinite(c.start) && Number.isFinite(c.end));
    }

    function loadCaptions() {
        if (!presenter) return Promise.resolve();
        if (!captionPromise) captionPromise = fetch('assets/transmission.vtt', {signal: controller.signal}).then(r => {
            if (!r.ok) throw Error('Caption file unavailable');
            return r.text();
        }).then(t => {
            if (disposed) return;
            cues = parseVtt(t);
            if (!cues.length) throw Error('No captions found');
            captionStatus.textContent = '';
            update();
        }).catch(e => {
            if (!disposed) {
                captionStatus.textContent = 'Captions could not be loaded. Check assets/transmission.vtt.';
                captionPromise = null;
            }
        });
        return captionPromise;
    }

    function update() {
        if (disposed) return;
        const t = current();
        if (!seeking) seek.value = t;
        $('[data-time]').textContent = `${fmt(t)} / ${fmt(Math.ceil(duration || 27.67))}`;
        seek.setAttribute('aria-valuetext', `${fmt(t)} of ${fmt(Math.ceil(duration || 27.67))}`);
        const line = captionsOn ? (cues.find(c => t >= c.start && t < c.end)?.text || '') : '';
        if (line !== captionText) {
            caption.textContent = line;
            captionText = line;
        }
        caption.hidden = !captionsOn || !line;
    }

    function paintState() {
        screen.classList.toggle('is-playing', playing);
        wave.classList.toggle('is-playing', playing);
        $('[data-play-icon]').textContent = playing ? 'Ⅱ' : '▶';
        $('[data-play-label]').textContent = playing ? 'Pause' : offset >= duration && duration > 0 ? 'Play again' : 'Play message';
        play.disabled = busy || !voiceBuffer;
        replay.disabled = busy || !voiceBuffer;
        seek.disabled = busy || !voiceBuffer;
    }

    function tick() {
        if (disposed || !playing) return;
        if (current() >= duration - .005) {
            pause(true);
            setStatus('Transmission ended. You can replay the message.');
            return;
        }
        update();
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches && analyser) {
            const freq = new Uint8Array(analyser.frequencyBinCount);
            analyser.getByteFrequencyData(freq);
            bars.forEach((bar, i) => bar.style.setProperty('--h', `${Math.max(8, Math.min(100, freq[Math.min(freq.length - 1, i * 2)] / 2.55))}%`));
        }
        frame = requestAnimationFrame(tick);
    }

    async function prepare() {
        if (disposed || voiceBuffer) return;
        if (loadPromise) return loadPromise;
        busy = true;
        paintState();
        retry.hidden = true;
        setStatus('Preparing transmission…');
        loadPromise = (async () => {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) throw Error('Web Audio API not supported');
            if (!context) {
                context = new AudioCtx();
                voiceGain = context.createGain();
                noiseGain = context.createGain();
                master = context.createGain();
                analyser = context.createAnalyser();
                analyser.fftSize = 256;
                voiceGain.connect(master);
                noiseGain.connect(master);
                master.connect(analyser);
                analyser.connect(context.destination);
            }
            const decode = async file => {
                const r = await fetch(file, {signal: controller.signal});
                if (!r.ok) throw Error(file);
                return context.decodeAudioData(await r.arrayBuffer());
            };
            const result = await Promise.all([decode('assets/transmission.mp3'), decode('assets/interference.mp3')]);
            if (disposed) return;
            [voiceBuffer, noiseBuffer] = result;
            duration = voiceBuffer.duration;
            seek.max = duration;
            syncGains();
            setStatus('Ready to receive the message.');
            update();
        })().catch(e => {
            if (!disposed) {
                setStatus('Unable to load the transmission. Check the connection and audio files.');
                retry.hidden = false;
            }
        }).finally(() => {
            loadPromise = null;
            busy = false;
            if (!disposed) paintState();
        });
        return loadPromise;
    }

    function pause(ended = false) {
        generation++;
        offset = ended ? duration : current();
        playing = false;
        stopSources();
        cancelAnimationFrame(frame);
        update();
        paintState();
    }

    async function begin(at) {
        if (disposed || !voiceBuffer || busy) return;
        const token = ++generation;
        busy = true;
        paintState();
        try {
            await context.resume();
            if (disposed || token !== generation) return;
            stopSources();
            offset = Math.max(0, Math.min(at, duration));
            if (offset >= duration) offset = 0;
            const when = context.currentTime + .025;
            for (const [buffer, gain, loop] of [[voiceBuffer, voiceGain, false], [noiseBuffer, noiseGain, true]]) {
                const node = context.createBufferSource();
                node.buffer = buffer;
                node.loop = loop;
                node.connect(gain);
                node.start(when, loop ? offset % buffer.duration : offset);
                if (loop) node.stop(when + duration - offset);
                else node.onended = () => {
                    if (!disposed && playing && token === generation) {
                        pause(true);
                        setStatus('Transmission ended. You can replay the message.');
                    }
                };
                sources.push(node);
            }
            startedAt = when;
            playing = true;
            setStatus('Receiving transmission.');
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(tick);
        } catch (e) {
            if (!disposed) {
                playing = false;
                stopSources();
                setStatus('Playback could not start. Please try again.');
            }
        } finally {
            busy = false;
            if (!disposed) {
                paintState();
                update();
            }
        }
    }

    play.addEventListener('click', () => {
        if (playing) {
            pause();
            setStatus('Paused.');
        } else begin(offset);
    });
    replay.addEventListener('click', () => {
        pause();
        begin(0);
    });
    seek.addEventListener('input', () => {
        const t = Number(seek.value);
        if (!seeking) {
            resumeAfterSeek = playing;
            seeking = true;
            pause();
        }
        offset = t;
        update();
        paintState();
    });
    seek.addEventListener('change', () => {
        const t = Number(seek.value);
        const resume = resumeAfterSeek;
        seeking = false;
        resumeAfterSeek = false;
        offset = t;
        update();
        paintState();
        if (resume && t < duration) begin(t); else setStatus('Playback position changed.');
    });
    [voiceInput, noiseInput, volume].forEach(el => el.addEventListener('input', syncGains));
    captionsInput.addEventListener('change', () => {
        captionsOn = captionsInput.checked;
        if (captionsOn) loadCaptions();
        update();
    });
    retry.addEventListener('click', prepare);
    $('[data-copy]').addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText($('[data-pupil-link]').href);
            $('[data-copy-status]').textContent = 'Pupil link copied.';
        } catch {
            $('[data-copy-status]').textContent = 'Copy the pupil link using your browser’s link menu.';
        }
    });
    syncGains();
    paintState();
    prepare();
    if (captionsOn) loadCaptions();
    return function cleanup() {
        disposed = true;
        generation++;
        controller.abort();
        cancelAnimationFrame(frame);
        stopSources();
        if (context) context.close().catch(() => {
        });
    };
};
