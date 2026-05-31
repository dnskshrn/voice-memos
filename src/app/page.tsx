'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { Mic } from 'lucide-react'
import { toast } from 'sonner'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '@/lib/utils'
import { PttButton } from '@/components/PttButton'
import { NoteCard } from '@/components/NoteCard'
import { useAudioRecorder } from '@/hooks/useAudioRecorder'
import { getNotes, createNote, deleteNote } from '@/lib/supabase/notes'
import { uploadAudio, deleteAudio } from '@/lib/supabase/storage'
import { Note } from '@/types/database'

export default function Home() {
  const [notes, setNotes] = useState<Note[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const initialNoteIds = useRef<Set<string> | null>(null)

  const {
    recordingState,
    recordingMode,
    duration,
    audioLevel,
    setRecordingMode,
    startRecording,
    stopRecording,
    cancelRecording,
    resetRecording,
  } = useAudioRecorder()

  useEffect(() => {
    getNotes()
      .then(data => {
        setNotes(data)
        initialNoteIds.current = new Set(data.map(n => n.id))
      })
      .catch(() => toast.error('Не удалось загрузить заметки'))
      .finally(() => setIsLoading(false))
  }, [])

  const handleStop = useCallback(async () => {
    const blob = await stopRecording()
    if (!blob || blob.size < 1000) {
      resetRecording()
      toast.error('Запись слишком короткая')
      return
    }

    const savedDuration = duration

    try {
      const ext = blob.type.includes('mp4') ? 'mp4' : 'webm'
      const filename = `note-${Date.now()}.${ext}`
      const file = new File([blob], filename, { type: blob.type })

      const audioUrl = await uploadAudio(blob, filename)

      const formData = new FormData()
      formData.append('audio', file)
      const res = await fetch('/api/transcribe', { method: 'POST', body: formData })
      const { transcript, error } = await res.json()

      if (error) throw new Error(error)

      const note = await createNote({
        duration_seconds: savedDuration,
        transcript: transcript ?? null,
        audio_url: audioUrl,
        title: null,
      })

      setNotes(prev => [note, ...prev])
      toast.success('Заметка сохранена')
    } catch (err) {
      console.error(err)
      toast.error('Не удалось сохранить заметку')
    } finally {
      resetRecording()
    }
  }, [stopRecording, duration, resetRecording])

  const handleDelete = useCallback(async (id: string) => {
    const note = notes.find(n => n.id === id)
    if (!note) return
    try {
      await deleteNote(id)
      if (note.audio_url) {
        const filename = note.audio_url.split('/').pop()
        if (filename) await deleteAudio(filename).catch(() => {})
      }
      setNotes(prev => prev.filter(n => n.id !== id))
      toast.success('Заметка удалена')
    } catch {
      toast.error('Не удалось удалить заметку')
    }
  }, [notes])

  const noteWord = (n: number) => {
    if (n % 10 === 1 && n % 100 !== 11) return 'заметка'
    if ([2,3,4].includes(n % 10) && ![12,13,14].includes(n % 100)) return 'заметки'
    return 'заметок'
  }

  return (
    <main className="min-h-screen bg-background">
      <div className="max-w-md mx-auto px-4 pb-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="flex items-center justify-between pt-14 pb-2"
        >
          <h1 className="text-lg font-medium text-foreground">Голосовые заметки</h1>
          <AnimatePresence mode="wait">
            <motion.span
              key={notes.length}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.15 }}
              className="text-sm text-muted-foreground"
            >
              {notes.length} {noteWord(notes.length)}
            </motion.span>
          </AnimatePresence>
        </motion.div>

        {/* Mode toggle */}
        <div className="flex justify-center pt-2">
          <div className="flex bg-muted rounded-full p-1 gap-0.5">
            {(['hold', 'lock'] as const).map(mode => (
              <button
                key={mode}
                onClick={() => setRecordingMode(mode)}
                className="relative px-4 py-1.5 rounded-full text-sm transition-colors"
              >
                {recordingMode === mode && (
                  <motion.div
                    layoutId="mode-pill"
                    className="absolute inset-0 bg-background rounded-full shadow-sm"
                    transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                  />
                )}
                <span className={cn(
                  'relative z-10 transition-colors',
                  recordingMode === mode ? 'text-foreground' : 'text-muted-foreground'
                )}>
                  {mode === 'hold' ? 'Удержание' : 'Блокировка'}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* PTT Button */}
        <PttButton
          recordingState={recordingState}
          recordingMode={recordingMode}
          duration={duration}
          audioLevel={audioLevel}
          onStart={startRecording}
          onStop={handleStop}
          onCancel={cancelRecording}
        />

        {/* Notes list */}
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-widest text-muted-foreground/50 px-1 mb-3">
            Недавние
          </p>
          {isLoading ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center py-12 text-muted-foreground text-sm"
            >
              Загрузка...
            </motion.div>
          ) : notes.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="flex flex-col items-center gap-3 py-16 text-muted-foreground"
            >
              <Mic className="w-8 h-8 opacity-20" />
              <p className="text-sm text-center">
                Пока нет заметок.<br />Удерживай кнопку для записи.
              </p>
            </motion.div>
          ) : (
            <div className="space-y-2">
              <AnimatePresence initial={false}>
                {notes.map(note => (
                  <motion.div
                    key={note.id}
                    initial={
                      initialNoteIds.current?.has(note.id)
                        ? false
                        : { opacity: 0, y: -8 }
                    }
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    transition={{ duration: 0.2, ease: 'easeOut' }}
                  >
                    <NoteCard note={note} onDelete={handleDelete} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
