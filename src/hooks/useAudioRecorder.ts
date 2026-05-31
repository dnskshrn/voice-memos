'use client'

import { useRef, useState, useCallback } from 'react'
import { useMotionValue, type MotionValue } from 'framer-motion'

export type RecordingMode = 'hold' | 'lock'
export type RecordingState = 'idle' | 'recording' | 'processing'

interface UseAudioRecorderReturn {
  recordingState: RecordingState
  recordingMode: RecordingMode
  duration: number
  audioLevel: MotionValue<number>
  setRecordingMode: (mode: RecordingMode) => void
  startRecording: () => Promise<void>
  stopRecording: () => Promise<Blob | null>
  cancelRecording: () => void
  resetRecording: () => void
}

const LEVEL_LERP = 0.2

export function useAudioRecorder(): UseAudioRecorderReturn {
  const [recordingState, setRecordingState] = useState<RecordingState>('idle')
  const [recordingMode, setRecordingMode] = useState<RecordingMode>('hold')
  const [duration, setDuration] = useState(0)
  const audioLevel = useMotionValue(0)

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<NodeJS.Timeout | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const recordingStateRef = useRef<RecordingState>('idle')
  const audioContextRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const rafRef = useRef<number | null>(null)
  const smoothLevelRef = useRef(0)
  const timeDomainDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null)

  recordingStateRef.current = recordingState

  const stopAudioAnalysis = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }

    analyserRef.current = null
    timeDomainDataRef.current = null
    smoothLevelRef.current = 0
    audioLevel.set(0)

    const audioContext = audioContextRef.current
    audioContextRef.current = null
    if (audioContext) {
      void audioContext.close()
    }
  }, [audioLevel])

  const startAudioAnalysis = useCallback(
    (stream: MediaStream) => {
      stopAudioAnalysis()

      const audioContext = new AudioContext()
      audioContextRef.current = audioContext

      const analyser = audioContext.createAnalyser()
      analyser.fftSize = 256
      analyserRef.current = analyser

      const source = audioContext.createMediaStreamSource(stream)
      source.connect(analyser)

      const buffer = new ArrayBuffer(analyser.fftSize)
      const dataArray = new Uint8Array(buffer)
      timeDomainDataRef.current = dataArray

      const tick = () => {
        const analyserNode = analyserRef.current
        const samples = timeDomainDataRef.current
        if (!analyserNode || !samples) return

        analyserNode.getByteTimeDomainData(samples)

        let sumSquares = 0
        for (let i = 0; i < samples.length; i++) {
          const sample = (samples[i] - 128) / 128
          sumSquares += sample * sample
        }

        const rms = Math.sqrt(sumSquares / samples.length)
        const normalized = Math.min(1, rms * 2.5)
        smoothLevelRef.current +=
          (normalized - smoothLevelRef.current) * LEVEL_LERP
        audioLevel.set(smoothLevelRef.current)

        rafRef.current = requestAnimationFrame(tick)
      }

      void audioContext.resume().then(() => {
        rafRef.current = requestAnimationFrame(tick)
      })
    },
    [audioLevel, stopAudioAnalysis],
  )

  const startTimer = useCallback(() => {
    setDuration(0)
    timerRef.current = setInterval(() => {
      setDuration(prev => prev + 1)
    }, 1000)
  }, [])

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      startAudioAnalysis(stream)

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : 'audio/webm'

      const mediaRecorder = new MediaRecorder(stream, { mimeType })
      mediaRecorderRef.current = mediaRecorder
      chunksRef.current = []

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data)
      }

      mediaRecorder.start(100)
      setRecordingState('recording')
      startTimer()
    } catch (error) {
      console.error('Failed to start recording:', error)
      stopAudioAnalysis()
    }
  }, [startTimer, startAudioAnalysis, stopAudioAnalysis])

  const resetRecording = useCallback(() => {
    stopTimer()
    stopAudioAnalysis()
    mediaRecorderRef.current = null
    streamRef.current?.getTracks().forEach(t => t.stop())
    streamRef.current = null
    chunksRef.current = []
    setRecordingState('idle')
    setDuration(0)
  }, [stopTimer, stopAudioAnalysis])

  const stopRecording = useCallback(async (): Promise<Blob | null> => {
    return new Promise((resolve) => {
      const mediaRecorder = mediaRecorderRef.current
      if (!mediaRecorder || recordingStateRef.current !== 'recording') {
        resolve(null)
        return
      }

      stopTimer()
      stopAudioAnalysis()
      setRecordingState('processing')

      mediaRecorder.onstop = () => {
        const mimeType = mediaRecorder.mimeType
        const blob = new Blob(chunksRef.current, { type: mimeType })
        streamRef.current?.getTracks().forEach(t => t.stop())
        streamRef.current = null
        mediaRecorderRef.current = null
        resolve(blob)
      }

      mediaRecorder.stop()
    })
  }, [stopTimer, stopAudioAnalysis])

  const cancelRecording = useCallback(() => {
    stopTimer()
    stopAudioAnalysis()
    mediaRecorderRef.current?.stop()
    streamRef.current?.getTracks().forEach(t => t.stop())
    streamRef.current = null
    mediaRecorderRef.current = null
    chunksRef.current = []
    setRecordingState('idle')
    setDuration(0)
  }, [stopTimer, stopAudioAnalysis])

  return {
    recordingState,
    recordingMode,
    duration,
    audioLevel,
    setRecordingMode,
    startRecording,
    stopRecording,
    cancelRecording,
    resetRecording,
  }
}
