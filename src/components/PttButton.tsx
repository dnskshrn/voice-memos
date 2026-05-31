'use client'

import { useRef } from 'react'
import { Mic, Loader2 } from 'lucide-react'
import {
  motion,
  AnimatePresence,
  useTransform,
  useMotionTemplate,
  type MotionValue,
} from 'framer-motion'
import { cn } from '@/lib/utils'
import { RecordingMode, RecordingState } from '@/hooks/useAudioRecorder'

interface PttButtonProps {
  recordingState: RecordingState
  recordingMode: RecordingMode
  duration: number
  audioLevel: MotionValue<number>
  onStart: () => void
  onStop: () => void
  onCancel: () => void
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0')
  const s = (seconds % 60).toString().padStart(2, '0')
  return `${m}:${s}`
}

export function PttButton({
  recordingState,
  recordingMode,
  duration,
  audioLevel,
  onStart,
  onStop,
  onCancel,
}: PttButtonProps) {
  const isRecording = recordingState === 'recording'
  const isProcessing = recordingState === 'processing'
  const pressTimer = useRef<NodeJS.Timeout | null>(null)

  const glowBlur = useTransform(audioLevel, [0, 1], [14, 44])
  const glowSpread = useTransform(audioLevel, [0, 1], [0, 22])
  const glowAlpha = useTransform(audioLevel, [0, 1], [0.35, 0.85])
  const recordingGlow = useMotionTemplate`0 0 ${glowBlur}px ${glowSpread}px oklch(0.704 0.191 22.216 / ${glowAlpha})`

  const ring1Scale = useTransform(audioLevel, [0, 1], [0.85, 1.55])
  const ring1Opacity = useTransform(audioLevel, [0, 1], [0.12, 0.55])
  const ring2Scale = useTransform(audioLevel, [0, 1], [0.9, 1.85])
  const ring2Opacity = useTransform(audioLevel, [0, 1], [0.08, 0.35])
  const recordingScale = useTransform(audioLevel, [0, 1], [0.93, 1])

  const handlePointerDown = () => {
    if (recordingMode !== 'hold') return
    pressTimer.current = setTimeout(() => onStart(), 0)
  }

  const handlePointerUp = () => {
    if (recordingMode !== 'hold') return
    if (pressTimer.current) clearTimeout(pressTimer.current)
    if (isRecording) onStop()
  }

  const handleClick = () => {
    if (recordingMode !== 'lock') return
    if (isRecording) onStop()
    else if (recordingState === 'idle') onStart()
  }

  const handleContextMenu = (e: React.MouseEvent) => e.preventDefault()

  const buttonLabel = isRecording
    ? 'отпусти'
    : recordingMode === 'lock'
      ? 'нажми'
      : 'держи'

  return (
    <div className="flex flex-col items-center gap-4 py-8">
      <div className="h-5 overflow-hidden">
        <AnimatePresence mode="wait">
          {isRecording && (
            <motion.span
              key="duration"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="block text-sm text-muted-foreground tabular-nums"
            >
              {formatDuration(duration)}
            </motion.span>
          )}
          {isProcessing && (
            <motion.span
              key="processing"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="block text-sm text-muted-foreground"
            >
              Распознаю...
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      <div className="relative flex items-center justify-center">
        <AnimatePresence>
          {isRecording && (
            <>
              <motion.span
                key="ring1"
                initial={{ scale: 0.85, opacity: 0 }}
                animate={{ scale: 0.85, opacity: 0.12 }}
                exit={{ scale: 0.85, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 300, damping: 28 }}
                style={{ scale: ring1Scale, opacity: ring1Opacity }}
                className="absolute w-40 h-40 rounded-full border-2 border-destructive/50 pointer-events-none"
              />
              <motion.span
                key="ring2"
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 0.9, opacity: 0.08 }}
                exit={{ scale: 0.9, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 260, damping: 30 }}
                style={{ scale: ring2Scale, opacity: ring2Opacity }}
                className="absolute w-40 h-40 rounded-full border border-destructive/30 pointer-events-none"
              />
            </>
          )}
        </AnimatePresence>

        <motion.button
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          onClick={handleClick}
          onContextMenu={handleContextMenu}
          disabled={isProcessing}
          style={{
            boxShadow: isRecording ? recordingGlow : undefined,
            scale: isRecording ? recordingScale : 1,
          }}
          whileTap={!isProcessing ? { scale: 0.88 } : {}}
          transition={{ type: 'spring', stiffness: 420, damping: 22 }}
          className={cn(
            'relative w-40 h-40 rounded-full border-2 select-none touch-none',
            'flex flex-col items-center justify-center gap-1.5',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            isProcessing
              ? 'cursor-not-allowed opacity-60 bg-muted border-border'
              : 'cursor-pointer',
            isRecording
              ? 'bg-destructive border-destructive shadow-[0_0_24px_-4px] shadow-destructive/40'
              : !isProcessing &&
                  'bg-destructive/10 border-destructive/45 hover:bg-destructive/15 hover:border-destructive shadow-[0_0_20px_-6px] shadow-destructive/25',
          )}
          aria-label={isRecording ? 'Остановить запись' : 'Начать запись'}
        >
          <AnimatePresence mode="wait">
            {isProcessing ? (
              <motion.div
                key="loader"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ duration: 0.15 }}
              >
                <Loader2
                  className={cn(
                    'w-10 h-10 animate-spin',
                    isRecording ? 'text-destructive-foreground' : 'text-destructive',
                  )}
                />
              </motion.div>
            ) : (
              <motion.div
                key="mic"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ duration: 0.15 }}
              >
                <Mic
                  className={cn(
                    'w-10 h-10',
                    isRecording ? 'text-destructive-foreground' : 'text-destructive',
                  )}
                />
              </motion.div>
            )}
          </AnimatePresence>

          <motion.span
            animate={{ opacity: isRecording ? 0.8 : 0.5 }}
            className={cn(
              'text-xs uppercase tracking-widest font-medium',
              isRecording ? 'text-destructive-foreground' : 'text-destructive',
            )}
          >
            {buttonLabel}
          </motion.span>
        </motion.button>
      </div>

      <AnimatePresence>
        {isRecording && recordingMode === 'lock' && (
          <motion.button
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            onClick={onCancel}
            className="text-xs text-muted-foreground hover:text-destructive transition-colors"
          >
            Отмена
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  )
}
