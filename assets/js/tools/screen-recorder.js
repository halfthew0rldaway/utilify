/* ========================================
   UTILIFY — Local Screen & Voice Recorder
   Browser MediaRecorder with Compressor Handoff
   ======================================== */

function formatRecordingDuration(totalSeconds) {
    const s = Math.max(0, Math.floor(totalSeconds || 0));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function pickSupportedRecorderMime(isAudioOnly) {
    if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
        return isAudioOnly ? 'audio/webm' : 'video/webm';
    }
    const list = isAudioOnly
        ? ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4']
        : ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
    return list.find(m => MediaRecorder.isTypeSupported(m)) || '';
}

if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
        const modeSel = document.getElementById('rec-mode');
        const timerEl = document.getElementById('rec-timer');
        const stateEl = document.getElementById('rec-state-label');
        const startBtn = document.getElementById('rec-start-btn');
        const stopBtn = document.getElementById('rec-stop-btn');
        const errorEl = document.getElementById('rec-error');
        const emptyEl = document.getElementById('rec-empty');
        const videoEl = document.getElementById('rec-video-preview');
        const audioEl = document.getElementById('rec-audio-preview');
        const metaEl = document.getElementById('rec-meta');
        const downloadBtn = document.getElementById('rec-download-btn');
        const sendBtn = document.getElementById('rec-send-compress');
        if (!startBtn) return;

        let recorder = null;
        let activeStreams = [];
        let chunks = [];
        let recordedBlob = null;
        let recordedFilename = 'recording.webm';
        let previewUrl = null;
        let timerInterval = null;
        let startedAt = 0;

        function stopStreams() {
            activeStreams.forEach(st => st.getTracks().forEach(t => t.stop()));
            activeStreams = [];
        }

        function setRecordingUi(isRec) {
            startBtn.disabled = isRec;
            stopBtn.disabled = !isRec;
            modeSel.disabled = isRec;
            stateEl.textContent = isRec ? 'Recording in progress…' : (recordedBlob ? 'Clip ready' : 'Ready');
            stateEl.style.color = isRec ? 'var(--signal)' : '';
        }

        startBtn.addEventListener('click', async () => {
            errorEl.style.display = 'none';
            if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices) {
                errorEl.textContent = 'MediaRecorder requires a modern browser over HTTPS or localhost.';
                errorEl.style.display = 'block';
                return;
            }

            const mode = modeSel.value;
            const audioOnly = mode === 'audio';
            try {
                let combinedStream;
                if (audioOnly) {
                    const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
                    activeStreams = [mic];
                    combinedStream = mic;
                } else {
                    const disp = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
                    activeStreams = [disp];
                    if (mode === 'screen-mic') {
                        const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
                        activeStreams.push(mic);
                        combinedStream = new MediaStream([...disp.getVideoTracks(), ...disp.getAudioTracks(), ...mic.getAudioTracks()]);
                    } else {
                        combinedStream = disp;
                    }
                    disp.getVideoTracks()[0]?.addEventListener('ended', () => {
                        if (recorder && recorder.state === 'recording') recorder.stop();
                    });
                }

                const mimeType = pickSupportedRecorderMime(audioOnly);
                chunks = [];
                recorder = mimeType ? new MediaRecorder(combinedStream, { mimeType }) : new MediaRecorder(combinedStream);

                recorder.ondataavailable = (e) => {
                    if (e.data && e.data.size > 0) chunks.push(e.data);
                };

                recorder.onstop = () => {
                    clearInterval(timerInterval);
                    stopStreams();
                    const type = recorder.mimeType || (audioOnly ? 'audio/webm' : 'video/webm');
                    recordedBlob = new Blob(chunks, { type });
                    const ext = type.includes('mp4') ? 'mp4' : type.includes('ogg') ? 'ogg' : 'webm';
                    recordedFilename = `utilify-${audioOnly ? 'voice' : 'screen'}-${Date.now()}.${ext}`;

                    if (previewUrl) URL.revokeObjectURL(previewUrl);
                    previewUrl = URL.createObjectURL(recordedBlob);
                    emptyEl.style.display = 'none';
                    if (audioOnly) {
                        videoEl.style.display = 'none';
                        audioEl.src = previewUrl;
                        audioEl.style.display = 'block';
                    } else {
                        audioEl.style.display = 'none';
                        videoEl.src = previewUrl;
                        videoEl.style.display = 'block';
                    }
                    metaEl.textContent = `${recordedFilename} · ${(recordedBlob.size / 1024).toFixed(1)} KB · ${type}`;
                    downloadBtn.disabled = false;
                    sendBtn.disabled = false;
                    setRecordingUi(false);
                    Toast.show('Recording saved to memory');
                };

                recorder.start(250);
                startedAt = Date.now();
                timerEl.textContent = '00:00';
                timerInterval = setInterval(() => {
                    timerEl.textContent = formatRecordingDuration((Date.now() - startedAt) / 1000);
                }, 500);
                setRecordingUi(true);
            } catch (err) {
                stopStreams();
                errorEl.textContent = err.message || 'Permission denied or capture cancelled.';
                errorEl.style.display = 'block';
                setRecordingUi(false);
            }
        });

        stopBtn.addEventListener('click', () => {
            if (recorder && recorder.state === 'recording') recorder.stop();
        });

        downloadBtn.addEventListener('click', () => {
            if (!recordedBlob) return;
            const url = URL.createObjectURL(recordedBlob);
            const a = document.createElement('a');
            a.href = url;
            a.download = recordedFilename;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            Toast.show('Clip downloaded');
        });

        sendBtn.addEventListener('click', () => {
            if (!recordedBlob || typeof UtilifyShared === 'undefined') return;
            UtilifyShared.sendFile('media-compressor', recordedBlob, recordedFilename);
        });

        window.addEventListener('pagehide', () => {
            clearInterval(timerInterval);
            stopStreams();
        });
    });
}
