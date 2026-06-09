/**
 * Audio.js — Browser audio capture and playback via Web Audio API.
 */

const AudioConfig = {
    sampleRate: 16000,
    channelCount: 1,
    chunkIntervalMs: 100,
    silenceThresholdMs: 800,
};

let audioContext = null;
let mediaStream = null;
let audioQueue = [];
let isPlaying = false;
let silenceTimer = null;
let audioBuffer = [];

async function startRecording() {
    try {
        mediaStream = await navigator.mediaDevices.getUserMedia({
            audio: {
                sampleRate: { ideal: AudioConfig.sampleRate },
                channelCount: { ideal: AudioConfig.channelCount },
                echoCancellation: true,
                noiseSuppression: true,
            }
        });

        audioContext = new (window.AudioContext || window.webkitAudioContext)({
            sampleRate: AudioConfig.sampleRate,
        });

        const source = audioContext.createMediaStreamSource(mediaStream);
        const bufferSize = 4096;
        const processor = audioContext.createScriptProcessor(bufferSize, 1, 1);

        source.connect(processor);
        processor.connect(audioContext.destination);

        processor.onaudioprocess = (event) => {
            if (!AppState.isRecording) return;

            const inputData = event.inputBuffer.getChannelData(0);

            const pcmBuffer = new Int16Array(inputData.length);
            for (let i = 0; i < inputData.length; i++) {
                const s = Math.max(-1, Math.min(1, inputData[i]));
                pcmBuffer[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
            }

            audioBuffer.push(...Array.from(pcmBuffer));

            const frameEnergy = inputData.reduce((sum, v) => sum + Math.abs(v), 0) / inputData.length;

            if (frameEnergy < 0.005) {
                if (!silenceTimer && audioBuffer.length > 0) {
                    silenceTimer = setTimeout(() => {
                        if (audioBuffer.length > 3200) {
                            sendAudioChunk(audioBuffer);
                        }
                        audioBuffer = [];
                        silenceTimer = null;
                    }, AudioConfig.silenceThresholdMs);
                }
            } else {
                if (silenceTimer) {
                    clearTimeout(silenceTimer);
                    silenceTimer = null;
                }

                if (audioBuffer.length >= AudioConfig.sampleRate * 3) {
                    sendAudioChunk(audioBuffer);
                    audioBuffer = [];
                }
            }
        };

        AppState._audioProcessor = processor;
        AppState._audioSource = source;

        AppState.isRecording = true;
        const btn = document.getElementById('recordBtn');
        btn.classList.add('recording');
        btn.querySelector('.record-text').textContent = 'Stop Speaking';
        btn.querySelector('.record-icon').textContent = '⏹';
        updateStatus('listening', 'Listening... Speak now!');

        console.log('Recording started');

    } catch (err) {
        console.error('Failed to start recording:', err);
        alert('Microphone access denied or not available. You can still type your messages.');
        AppState.isRecording = false;
    }
}

function sendAudioChunk(pcmArray) {
    if (!AppState.currentSessionId) return;

    const pcmBytes = new Uint8Array(new Int16Array(pcmArray).buffer);
    let binary = '';
    for (let i = 0; i < pcmBytes.byteLength; i++) {
        binary += String.fromCharCode(pcmBytes[i]);
    }
    const base64 = btoa(binary);

    // Use actual AudioContext sample rate (browser may ignore our requested 16kHz)
    const actualRate = audioContext ? audioContext.sampleRate : AudioConfig.sampleRate;

    sendWSMessage('audio', {
        session_id: AppState.currentSessionId,
        data: base64,
        is_final: true,
        sample_rate: actualRate,
    });

    console.log(`Sent audio: ${pcmArray.length} samples, rate=${actualRate}Hz, duration=${(pcmArray.length / actualRate).toFixed(1)}s`);
}

async function stopRecording() {
    AppState.isRecording = false;

    if (audioBuffer.length > 1600) {
        sendAudioChunk(audioBuffer);
    }
    audioBuffer = [];

    if (silenceTimer) {
        clearTimeout(silenceTimer);
        silenceTimer = null;
    }

    if (AppState._audioProcessor) {
        AppState._audioProcessor.disconnect();
        AppState._audioProcessor = null;
    }
    if (AppState._audioSource) {
        AppState._audioSource.disconnect();
        AppState._audioSource = null;
    }

    if (mediaStream) {
        mediaStream.getTracks().forEach(track => track.stop());
        mediaStream = null;
    }

    if (audioContext && audioContext.state !== 'closed') {
        await audioContext.close();
        audioContext = null;
    }

    const btn = document.getElementById('recordBtn');
    btn.classList.remove('recording');
    btn.querySelector('.record-text').textContent = 'Start Speaking';
    btn.querySelector('.record-icon').textContent = '🎤';

    updateStatus('processing', 'Processing your speech...');
    console.log('Recording stopped');
}

async function playAudio(base64Data) {
    try {
        const binaryStr = atob(base64Data);
        const bytes = new Uint8Array(binaryStr.length);
        for (let i = 0; i < binaryStr.length; i++) {
            bytes[i] = binaryStr.charCodeAt(i);
        }

        const blob = new Blob([bytes], { type: 'audio/mpeg' });
        const url = URL.createObjectURL(blob);

        const audio = new Audio(url);
        audio.onended = () => {
            URL.revokeObjectURL(url);
            updateStatus('listening', 'Your turn — speak or type your response');
        };
        audio.onerror = () => {
            console.error('Audio playback failed');
            URL.revokeObjectURL(url);
            updateStatus('listening', 'Your turn — speak or type your response');
        };

        await audio.play();
    } catch (err) {
        console.error('Failed to play audio:', err);
        updateStatus('listening', 'Your turn — speak or type your response');
    }
}
