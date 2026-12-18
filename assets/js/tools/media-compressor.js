function encodePcm16Wav(channels, sampleRate) {
    const numChannels = channels.length;
    const numFrames = channels[0].length;
    const bytesPerSample = 2;
    const blockAlign = numChannels * bytesPerSample;
    const dataBytes = numFrames * blockAlign;
    const buffer = new ArrayBuffer(44 + dataBytes);
    const view = new DataView(buffer);

    function writeStr(offset, str) {
        for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
    }

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataBytes, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * blockAlign, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, dataBytes, true);

    let offset = 44;
    for (let i = 0; i < numFrames; i++) {
        for (let ch = 0; ch < numChannels; ch++) {
            const s = Math.max(-1, Math.min(1, channels[ch][i] || 0));
            view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
            offset += 2;
        }
    }
    return new Uint8Array(buffer);
}

function formatMediaBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

document.addEventListener('DOMContentLoaded', () => {
    const tabVideo = document.getElementById('tab-video');
    const tabAudio = document.getElementById('tab-audio');
    const panelVideo = document.getElementById('panel-video');
    const panelAudio = document.getElementById('panel-audio');
    const codecInfo = document.getElementById('media-codec-info');

    const vidDropzone = document.getElementById('vid-dropzone');
    const vidInput = document.getElementById('vid-file-input');
    const vidStage = document.getElementById('vid-stage');
    const vidFilename = document.getElementById('vid-filename');
    const vidMeta = document.getElementById('vid-meta');
    const vidPreview = document.getElementById('vid-preview');
    const vidResolution = document.getElementById('vid-resolution');
    const vidBitrate = document.getElementById('vid-bitrate');
    const vidFps = document.getElementById('vid-fps');
    const vidMuteToggle = document.getElementById('vid-mute-toggle');
    const vidCompressBtn = document.getElementById('vid-compress-btn');
    const vidFrameBtn = document.getElementById('vid-frame-btn');
    const vidStatus = document.getElementById('vid-status');
    const vidOutputBar = document.getElementById('vid-output-bar');
    const vidOutputStats = document.getElementById('vid-output-stats');
    const vidDownloadLink = document.getElementById('vid-download-link');

    const audDropzone = document.getElementById('aud-dropzone');
    const audInput = document.getElementById('aud-file-input');
    const audStage = document.getElementById('aud-stage');
    const audFilename = document.getElementById('aud-filename');
    const audMeta = document.getElementById('aud-meta');
    const audWaveform = document.getElementById('aud-waveform');
    const audPlayer = document.getElementById('aud-player');
    const audRate = document.getElementById('aud-rate');
    const audMonoToggle = document.getElementById('aud-mono-toggle');
    const audNormToggle = document.getElementById('aud-norm-toggle');
    const audExportWav = document.getElementById('aud-export-wav');
    const audStatus = document.getElementById('aud-status');
    const audOutputBar = document.getElementById('aud-output-bar');
    const audOutputStats = document.getElementById('aud-output-stats');
    const audDownloadLink = document.getElementById('aud-download-link');

    function pickSupportedVideoMime() {
        if (typeof MediaRecorder === 'undefined') return '';
        const candidates = [
            'video/webm;codecs=vp9,opus',
            'video/webm;codecs=vp8,opus',
            'video/webm;codecs=vp9',
            'video/webm'
        ];
        return candidates.find(m => MediaRecorder.isTypeSupported(m)) || '';
    }

    const supportedMime = pickSupportedVideoMime();
    codecInfo.textContent = supportedMime ? `Local codec: ${supportedMime.split(';')[0]}` : 'MediaRecorder unavailable (frame & audio tools active)';

    function switchTab(mode) {
        const isVid = mode === 'video';
        panelVideo.style.display = isVid ? '' : 'none';
        panelAudio.style.display = isVid ? 'none' : '';
        tabVideo.classList.toggle('active', isVid);
        tabAudio.classList.toggle('active', !isVid);
        tabVideo.setAttribute('aria-selected', isVid ? 'true' : 'false');
        tabAudio.setAttribute('aria-selected', !isVid ? 'true' : 'false');
    }
    tabVideo.addEventListener('click', () => switchTab('video'));
    tabAudio.addEventListener('click', () => switchTab('audio'));

    function bindSwitch(btn) {
        btn.addEventListener('click', () => {
            const on = btn.classList.toggle('on');
            btn.setAttribute('aria-checked', on ? 'true' : 'false');
        });
    }
    bindSwitch(vidMuteToggle);
    bindSwitch(audMonoToggle);
    bindSwitch(audNormToggle);

    // --- VIDEO WORKSPACE ---
    let currentVideoFile = null;
    let currentVideoUrl = null;
    let currentOutVideoUrl = null;

    function loadVideoFile(file) {
        if (!file || !file.type.startsWith('video/')) {
            Toast.show('Please choose a valid video file');
            return;
        }
        if (currentVideoUrl) URL.revokeObjectURL(currentVideoUrl);
        currentVideoFile = file;
        currentVideoUrl = URL.createObjectURL(file);
        vidPreview.src = currentVideoUrl;
        vidStage.style.display = '';
        vidFilename.textContent = file.name;
        vidOutputBar.style.display = 'none';
        vidPreview.onloadedmetadata = () => {
            vidMeta.textContent = `${vidPreview.videoWidth}×${vidPreview.videoHeight} · ${vidPreview.duration.toFixed(1)}s · ${formatMediaBytes(file.size)}`;
            vidCompressBtn.disabled = !supportedMime;
            vidFrameBtn.disabled = false;
            vidStatus.textContent = 'Ready to compress or extract frames.';
        };
    }

    vidDropzone.addEventListener('click', () => vidInput.click());
    vidDropzone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); vidInput.click(); } });
    vidInput.addEventListener('change', () => { if (vidInput.files[0]) loadVideoFile(vidInput.files[0]); vidInput.value = ''; });
    vidDropzone.addEventListener('dragover', (e) => { e.preventDefault(); vidDropzone.classList.add('drag-over'); });
    vidDropzone.addEventListener('dragleave', () => vidDropzone.classList.remove('drag-over'));
    vidDropzone.addEventListener('drop', (e) => { e.preventDefault(); vidDropzone.classList.remove('drag-over'); if (e.dataTransfer.files[0]) loadVideoFile(e.dataTransfer.files[0]); });

    vidFrameBtn.addEventListener('click', () => {
        if (!vidPreview.videoWidth) return;
        const canvas = document.createElement('canvas');
        canvas.width = vidPreview.videoWidth;
        canvas.height = vidPreview.videoHeight;
        canvas.getContext('2d').drawImage(vidPreview, 0, 0);
        canvas.toBlob(blob => {
            if (!blob) return;
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            const base = (currentVideoFile?.name || 'frame').replace(/\.[^.]+$/, '');
            a.href = url;
            a.download = `${base}-frame-${Math.round(vidPreview.currentTime * 10) / 10}s.webp`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            Toast.show('Frame extracted');
        }, 'image/webp', 0.92);
    });

    vidCompressBtn.addEventListener('click', async () => {
        if (!currentVideoFile || !supportedMime) return;
        const maxH = parseInt(vidResolution.value, 10) || 0;
        const bps = parseInt(vidBitrate.value, 10) || 1200000;
        const fps = parseInt(vidFps.value, 10) || 30;
        const mute = vidMuteToggle.classList.contains('on');

        let w = vidPreview.videoWidth;
        let h = vidPreview.videoHeight;
        if (maxH > 0 && h > maxH) {
            const scale = maxH / h;
            w = Math.max(2, Math.round((w * scale) / 2) * 2);
            h = Math.max(2, Math.round((h * scale) / 2) * 2);
        }

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');

        const canvasStream = canvas.captureStream(fps);
        const tracks = [...canvasStream.getVideoTracks()];
        if (!mute && typeof vidPreview.captureStream === 'function') {
            try {
                const srcStream = vidPreview.captureStream();
                srcStream.getAudioTracks().forEach(t => tracks.push(t));
            } catch { /* ignore audio track capture fallback */ }
        }
        const combined = new MediaStream(tracks);
        const chunks = [];
        const recorder = new MediaRecorder(combined, { mimeType: supportedMime, videoBitsPerSecond: bps });

        vidCompressBtn.disabled = true;
        vidOutputBar.style.display = 'none';
        vidStatus.textContent = 'Compressing locally (real-time playback)…';

        recorder.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
        const finished = new Promise(resolve => { recorder.onstop = resolve; });

        vidPreview.pause();
        vidPreview.currentTime = 0;
        vidPreview.muted = true;

        let rafId = null;
        const drawLoop = () => {
            if (!vidPreview.paused && !vidPreview.ended) {
                ctx.drawImage(vidPreview, 0, 0, w, h);
                const pct = vidPreview.duration ? Math.min(99, Math.round((vidPreview.currentTime / vidPreview.duration) * 100)) : 0;
                vidStatus.textContent = `Compressing locally… ${pct}%`;
                rafId = requestAnimationFrame(drawLoop);
            }
        };

        recorder.start(250);
        await vidPreview.play();
        drawLoop();

        await new Promise(resolve => {
            vidPreview.onended = resolve;
        });
        if (rafId) cancelAnimationFrame(rafId);
        recorder.stop();
        await finished;
        vidPreview.muted = false;
        vidCompressBtn.disabled = false;

        const outBlob = new Blob(chunks, { type: supportedMime.split(';')[0] });
        if (currentOutVideoUrl) URL.revokeObjectURL(currentOutVideoUrl);
        currentOutVideoUrl = URL.createObjectURL(outBlob);

        const saved = ((currentVideoFile.size - outBlob.size) / currentVideoFile.size) * 100;
        vidOutputStats.textContent = `${formatMediaBytes(currentVideoFile.size)} → ${formatMediaBytes(outBlob.size)} (${saved >= 0 ? '-' : '+'}${Math.abs(saved).toFixed(1)}%) · ${w}×${h}`;
        vidDownloadLink.href = currentOutVideoUrl;
        vidDownloadLink.download = `${currentVideoFile.name.replace(/\.[^.]+$/, '')}-compressed.webm`;
        vidOutputBar.style.display = '';
        vidStatus.textContent = 'Compression complete.';
        Toast.show('Video compressed');
    });

    // --- AUDIO WORKSPACE ---
    let currentAudioFile = null;
    let decodedAudioBuffer = null;
    let currentOutAudioUrl = null;

    function drawWaveform(audioBuffer) {
        const ctx = audWaveform.getContext('2d');
        const w = audWaveform.width;
        const h = audWaveform.height;
        ctx.clearRect(0, 0, w, h);
        const data = audioBuffer.getChannelData(0);
        const step = Math.max(1, Math.floor(data.length / w));
        const mid = h / 2;
        ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--signal').trim() || '#C83223';
        for (let x = 0; x < w; x++) {
            let min = 1;
            let max = -1;
            for (let j = 0; j < step; j++) {
                const v = data[x * step + j] || 0;
                if (v < min) min = v;
                if (v > max) max = v;
            }
            const yTop = mid + min * (mid - 8);
            const barH = Math.max(2, (max - min) * (mid - 8));
            ctx.fillRect(x, yTop, 1, barH);
        }
    }

    async function loadAudioFile(file) {
        if (!file || !file.type.startsWith('audio/')) {
            Toast.show('Please choose a valid audio file');
            return;
        }
        currentAudioFile = file;
        audStage.style.display = '';
        audFilename.textContent = file.name;
        audStatus.textContent = 'Decoding audio locally…';
        audOutputBar.style.display = 'none';
        try {
            const arr = await file.arrayBuffer();
            const AC = window.AudioContext || window.webkitAudioContext;
            const ctx = new AC();
            decodedAudioBuffer = await ctx.decodeAudioData(arr);
            await ctx.close();
            audMeta.textContent = `${decodedAudioBuffer.duration.toFixed(1)}s · ${decodedAudioBuffer.sampleRate} Hz · ${decodedAudioBuffer.numberOfChannels}ch · ${formatMediaBytes(file.size)}`;
            drawWaveform(decodedAudioBuffer);
            audPlayer.src = URL.createObjectURL(file);
            audExportWav.disabled = false;
            audStatus.textContent = 'Ready to resample and export.';
        } catch (err) {
            audStatus.textContent = `Could not decode audio: ${err.message}`;
        }
    }

    audDropzone.addEventListener('click', () => audInput.click());
    audDropzone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); audInput.click(); } });
    audInput.addEventListener('change', () => { if (audInput.files[0]) loadAudioFile(audInput.files[0]); audInput.value = ''; });
    audDropzone.addEventListener('dragover', (e) => { e.preventDefault(); audDropzone.classList.add('drag-over'); });
    audDropzone.addEventListener('dragleave', () => audDropzone.classList.remove('drag-over'));
    audDropzone.addEventListener('drop', (e) => { e.preventDefault(); audDropzone.classList.remove('drag-over'); if (e.dataTransfer.files[0]) loadAudioFile(e.dataTransfer.files[0]); });

    audExportWav.addEventListener('click', async () => {
        if (!decodedAudioBuffer || !currentAudioFile) return;
        const targetRate = parseInt(audRate.value, 10) || 22050;
        const mono = audMonoToggle.classList.contains('on');
        const normalize = audNormToggle.classList.contains('on');
        const outChannels = mono ? 1 : Math.min(2, decodedAudioBuffer.numberOfChannels);
        const frameCount = Math.max(1, Math.ceil(decodedAudioBuffer.duration * targetRate));

        audExportWav.disabled = true;
        audStatus.textContent = 'Resampling offline…';
        try {
            const offline = new OfflineAudioContext(outChannels, frameCount, targetRate);
            const src = offline.createBufferSource();
            src.buffer = decodedAudioBuffer;
            src.connect(offline.destination);
            src.start(0);
            const rendered = await offline.startRendering();

            const channelData = [];
            let peak = 0;
            for (let c = 0; c < rendered.numberOfChannels; c++) {
                const copy = new Float32Array(rendered.getChannelData(c));
                if (normalize) {
                    for (let i = 0; i < copy.length; i++) {
                        const a = Math.abs(copy[i]);
                        if (a > peak) peak = a;
                    }
                }
                channelData.push(copy);
            }
            if (normalize && peak > 0.001) {
                const gain = 0.891 / peak;
                channelData.forEach(arr => {
                    for (let i = 0; i < arr.length; i++) arr[i] = Math.max(-1, Math.min(1, arr[i] * gain));
                });
            }

            const wavBytes = encodePcm16Wav(channelData, targetRate);
            const blob = new Blob([wavBytes], { type: 'audio/wav' });
            if (currentOutAudioUrl) URL.revokeObjectURL(currentOutAudioUrl);
            currentOutAudioUrl = URL.createObjectURL(blob);

            audPlayer.src = currentOutAudioUrl;
            const saved = ((currentAudioFile.size - blob.size) / currentAudioFile.size) * 100;
            audOutputStats.textContent = `${formatMediaBytes(currentAudioFile.size)} → ${formatMediaBytes(blob.size)} (${saved >= 0 ? '-' : '+'}${Math.abs(saved).toFixed(1)}%) · ${targetRate} Hz · ${outChannels}ch`;
            audDownloadLink.href = currentOutAudioUrl;
            audDownloadLink.download = `${currentAudioFile.name.replace(/\.[^.]+$/, '')}-${targetRate}hz.wav`;
            audOutputBar.style.display = '';
            audStatus.textContent = 'Audio export ready.';
            Toast.show('Audio processed');
        } catch (err) {
            audStatus.textContent = `Processing failed: ${err.message}`;
        } finally {
            audExportWav.disabled = false;
        }
    });

    if (typeof UtilifyShared !== 'undefined') {
        UtilifyShared.consumeFile('media-compressor').then(file => {
            if (!file) return;
            if (file.type.startsWith('audio/')) {
                switchTab('audio');
                loadAudioFile(file);
            } else {
                switchTab('video');
                loadVideoFile(file);
            }
            Toast.show(`Loaded ${file.name}`);
        });
    }
});
