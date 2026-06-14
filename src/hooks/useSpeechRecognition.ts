import { useCallback, useMemo, useRef, useState } from 'react';
import { transcribeAudio } from '../core/asrClient';
import {
  calculateRms,
  createVoiceActivityState,
  resetVoiceActivityState,
  trackVoiceActivityFrame,
  type VoiceActivityConfig
} from '../core/voiceActivity';
import { encodeWav } from '../core/wavEncoder';

type RecognitionStatus = '未开启' | '正在录音' | '识别中' | '执行完成' | '错误提示';

type AudioContextConstructor = typeof AudioContext;

const voiceActivityConfig: VoiceActivityConfig = {
  speechThreshold: 0.018,
  minSpeechMs: 240,
  silenceMsToCommit: 1_000
};

export function useSpeechRecognition() {
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const audioSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const audioSamplesRef = useRef<Float32Array[]>([]);
  const audioSampleRateRef = useRef(16_000);
  const voiceActivityRef = useRef(createVoiceActivityState());
  const isTranscribingRef = useRef(false);
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [alternatives, setAlternatives] = useState<string[]>([]);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState<RecognitionStatus>('未开启');

  const isSupported = useMemo(() => {
    if (typeof window === 'undefined') {
      return false;
    }

    return (
      typeof navigator.mediaDevices?.getUserMedia === 'function' &&
      (typeof window.AudioContext === 'function' ||
        typeof (window as typeof window & { webkitAudioContext?: AudioContextConstructor }).webkitAudioContext === 'function' ||
        typeof MediaRecorder === 'function')
    );
  }, []);

  const cleanupStream = useCallback(() => {
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
  }, []);

  const cleanupAudioNodes = useCallback(async () => {
    audioProcessorRef.current?.disconnect();
    audioProcessorRef.current = null;
    audioSourceRef.current?.disconnect();
    audioSourceRef.current = null;
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      await audioContextRef.current.close().catch(() => undefined);
    }
    audioContextRef.current = null;
  }, []);

  const transcribeAudioBlob = useCallback(
    async (audioBlob: Blob) => {
      if (audioBlob.size === 0) {
        setError('没有录到有效音频，请重试');
        setStatus('错误提示');
        return;
      }

      try {
        const result = await transcribeAudio(audioBlob);
        setTranscript(result.text);
        setAlternatives(result.alternatives);
        setStatus('执行完成');
      } catch (asrError) {
        setError(asrError instanceof Error ? asrError.message : 'Qwen3-ASR 语音识别失败');
        setStatus('错误提示');
      }
    },
    []
  );

  const createWavFromSamples = useCallback((sampleChunks: Float32Array[]) => {
    const totalLength = sampleChunks.reduce((sum, samples) => sum + samples.length, 0);
    const samples = new Float32Array(totalLength);
    let offset = 0;
    sampleChunks.forEach((chunk) => {
      samples.set(chunk, offset);
      offset += chunk.length;
    });

    return encodeWav({ samples, sampleRate: audioSampleRateRef.current });
  }, []);

  const submitCurrentSpeechSegment = useCallback(() => {
    if (isTranscribingRef.current || audioSamplesRef.current.length === 0) {
      return;
    }

    const samples = audioSamplesRef.current;
    audioSamplesRef.current = [];
    const audioBlob = createWavFromSamples(samples);

    isTranscribingRef.current = true;
    setStatus('识别中');
    void transcribeAudioBlob(audioBlob).finally(() => {
      isTranscribingRef.current = false;
      if (mediaStreamRef.current && audioProcessorRef.current) {
        setStatus('正在录音');
      }
    });
  }, [createWavFromSamples, transcribeAudioBlob]);

  const startWavRecording = useCallback((stream: MediaStream) => {
    const AudioContextClass =
      window.AudioContext || (window as typeof window & { webkitAudioContext?: AudioContextConstructor }).webkitAudioContext;
    if (!AudioContextClass) {
      return false;
    }

    const audioContext = new AudioContextClass();
    const source = audioContext.createMediaStreamSource(stream);
    const processor = audioContext.createScriptProcessor(4096, 1, 1);

    audioSamplesRef.current = [];
    audioSampleRateRef.current = audioContext.sampleRate;
    processor.onaudioprocess = (event) => {
      const samples = new Float32Array(event.inputBuffer.getChannelData(0));
      audioSamplesRef.current.push(samples);

      const frameMs = (samples.length / audioContext.sampleRate) * 1_000;
      const { shouldCommit } = trackVoiceActivityFrame(
        voiceActivityRef.current,
        calculateRms(samples),
        frameMs,
        voiceActivityConfig
      );

      if (shouldCommit) {
        submitCurrentSpeechSegment();
      }
    };

    source.connect(processor);
    processor.connect(audioContext.destination);
    audioContextRef.current = audioContext;
    audioSourceRef.current = source;
    audioProcessorRef.current = processor;
    void audioContext.resume().catch(() => undefined);
    return true;
  }, [submitCurrentSpeechSegment]);

  const startMediaRecorderRecording = useCallback(
    (stream: MediaStream) => {
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        setIsListening(false);
        setStatus('识别中');
        cleanupStream();

        const audioBlob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        chunksRef.current = [];
        await transcribeAudioBlob(audioBlob);
      };

      recorder.onerror = () => {
        setError('录音失败，请检查麦克风权限');
        setStatus('错误提示');
        setIsListening(false);
        cleanupStream();
      };

      recorder.start();
    },
    [cleanupStream, transcribeAudioBlob]
  );

  const startListening = useCallback(async () => {
    if (!isSupported) {
      setError('当前浏览器不支持麦克风录音，请使用最新版 Chrome 或 Edge');
      setStatus('错误提示');
      return;
    }

    try {
      setTranscript('');
      setAlternatives([]);
      setInterimTranscript('');
      setError('');
      chunksRef.current = [];
      audioSamplesRef.current = [];
      resetVoiceActivityState(voiceActivityRef.current);

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      if (!startWavRecording(stream)) {
        startMediaRecorderRecording(stream);
      }
      setIsListening(true);
      setStatus('正在录音');
    } catch (recordingError) {
      setError(recordingError instanceof Error ? recordingError.message : '无法启动麦克风录音');
      setStatus('错误提示');
      setIsListening(false);
      cleanupStream();
    }
  }, [cleanupStream, isSupported, startMediaRecorderRecording, startWavRecording]);

  const stopListening = useCallback(() => {
    if (audioProcessorRef.current || audioContextRef.current) {
      setIsListening(false);
      const processor = audioProcessorRef.current;
      const source = audioSourceRef.current;
      audioProcessorRef.current = null;
      audioSourceRef.current = null;
      void (async () => {
        processor?.disconnect();
        source?.disconnect();
        audioSamplesRef.current = [];
        cleanupStream();
        await cleanupAudioNodes();
        resetVoiceActivityState(voiceActivityRef.current);
        setStatus('未开启');
      })();
      return;
    }

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = null;
      recorder.stop();
      chunksRef.current = [];
      cleanupStream();
      resetVoiceActivityState(voiceActivityRef.current);
      setIsListening(false);
      setStatus('未开启');
      return;
    }

    setIsListening(false);
    setStatus('未开启');
    cleanupStream();
    resetVoiceActivityState(voiceActivityRef.current);
  }, [cleanupAudioNodes, cleanupStream]);

  return {
    isSupported,
    isListening,
    transcript,
    alternatives,
    interimTranscript,
    error,
    status,
    startListening,
    stopListening
  };
}
