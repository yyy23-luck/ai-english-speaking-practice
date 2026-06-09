"""
Audio processing utilities: VAD, resampling, format conversion.
"""
import logging
import numpy as np
from app.config import settings

logger = logging.getLogger(__name__)


def resample_audio(
    audio: np.ndarray,
    orig_sr: int,
    target_sr: int = 16000,
) -> np.ndarray:
    """Resample audio to target sample rate."""
    if orig_sr == target_sr:
        return audio
    try:
        import librosa
        return librosa.resample(audio, orig_sr=orig_sr, target_sr=target_sr)
    except ImportError:
        # Simple linear resampling fallback
        duration = len(audio) / orig_sr
        target_len = int(duration * target_sr)
        indices = np.linspace(0, len(audio) - 1, target_len)
        return np.interp(indices, np.arange(len(audio)), audio)


def detect_speech_boundaries(
    audio: np.ndarray,
    sample_rate: int = 16000,
    silence_threshold_ms: int = 800,
) -> list[tuple[int, int]]:
    """
    Detect speech segments using energy-based VAD.

    Args:
        audio: Audio samples (float32, -1.0 to 1.0).
        sample_rate: Sample rate in Hz.
        silence_threshold_ms: Silence duration to mark end of speech.

    Returns:
        List of (start_sample, end_sample) tuples.
    """
    try:
        import webrtcvad

        vad = webrtcvad.Vad(2)  # Aggressiveness: 0-3

        # Convert to 16-bit PCM for webrtcvad
        audio_int16 = (audio * 32767).astype(np.int16)
        frame_size = int(sample_rate * 0.03)  # 30ms frames (required by webrtcvad)

        speech_segments = []
        in_speech = False
        silence_frames = 0
        speech_start = 0
        max_silence_frames = int(silence_threshold_ms / 30)

        for i in range(0, len(audio_int16) - frame_size, frame_size):
            frame = audio_int16[i:i + frame_size].tobytes()
            is_speech = vad.is_speech(frame, sample_rate)

            if is_speech and not in_speech:
                in_speech = True
                speech_start = i
                silence_frames = 0
            elif not is_speech and in_speech:
                silence_frames += 1
                if silence_frames >= max_silence_frames:
                    speech_segments.append((speech_start, i))
                    in_speech = False
                    silence_frames = 0
            elif is_speech and in_speech:
                silence_frames = 0

        # Handle final segment
        if in_speech:
            speech_segments.append((speech_start, len(audio_int16)))

        return speech_segments

    except ImportError:
        logger.debug("webrtcvad not available, using energy-based VAD")
        return _energy_vad(audio, sample_rate, silence_threshold_ms)


def _energy_vad(
    audio: np.ndarray,
    sample_rate: int,
    silence_threshold_ms: int,
) -> list[tuple[int, int]]:
    """Fallback energy-based VAD."""
    frame_len = int(sample_rate * 0.03)  # 30ms
    if len(audio) < frame_len:
        return []

    # Compute frame energies
    energies = []
    for i in range(0, len(audio) - frame_len, frame_len):
        frame = audio[i:i + frame_len]
        energies.append(np.sqrt(np.mean(frame ** 2)))

    if not energies:
        return []

    energies = np.array(energies)
    energy_threshold = np.mean(energies) * 0.3 + np.median(energies) * 0.1

    # Convert to speech/non-speech
    speech_frames = energies > energy_threshold
    silence_frame_count = int(silence_threshold_ms / 30)

    # Find segments
    segments = []
    in_speech = False
    speech_start_frame = 0
    silence_count = 0

    for i, is_speech in enumerate(speech_frames):
        if is_speech and not in_speech:
            in_speech = True
            speech_start_frame = i
            silence_count = 0
        elif not is_speech and in_speech:
            silence_count += 1
            if silence_count >= silence_frame_count:
                end_sample = i * frame_len
                start_sample = speech_start_frame * frame_len
                if end_sample - start_sample > frame_len:  # min 30ms
                    segments.append((start_sample, end_sample))
                in_speech = False
                silence_count = 0
        elif is_speech and in_speech:
            silence_count = 0

    if in_speech:
        segments.append((speech_start_frame * frame_len, len(audio)))

    return segments


def pcm_to_float32(pcm_bytes: bytes) -> np.ndarray:
    """Convert 16-bit PCM bytes to float32 numpy array."""
    audio = np.frombuffer(pcm_bytes, dtype=np.int16)
    return audio.astype(np.float32) / 32768.0


def float32_to_pcm(audio: np.ndarray) -> bytes:
    """Convert float32 numpy array (-1.0 to 1.0) to 16-bit PCM bytes."""
    audio_int16 = (np.clip(audio, -1.0, 1.0) * 32767).astype(np.int16)
    return audio_int16.tobytes()
