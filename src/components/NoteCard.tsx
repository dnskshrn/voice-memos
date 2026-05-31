'use client'

import { useState } from 'react'
import { ChevronDown, Play, Copy, Trash2 } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '@/lib/utils'
import { Note } from '@/types/database'

interface NoteCardProps {
  note: Note
  onDelete: (id: string) => void
}

function formatTime(dateStr: string): string {
  const date = new Date(dateStr)
  const now = new Date()
  const todayStr = new Date().toDateString()
  const yesterdayDate = new Date()
  yesterdayDate.setDate(yesterdayDate.getDate() - 1)

  const time = date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })

  if (date.toDateString() === todayStr) return `Сегодня, ${time}`
  if (date.toDateString() === yesterdayDate.toDateString()) return `Вчера, ${time}`
  return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }) + `, ${time}`
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0')
  const s = (seconds % 60).toString().padStart(2, '0')
  return `${m}:${s}`
}

export function NoteCard({ note, onDelete }: NoteCardProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)

  const preview = note.transcript
    ? note.transcript.slice(0, 80) + (note.transcript.length > 80 ? '...' : '')
    : 'Нет транскрипции'

  const handleCopy = () => {
    if (note.transcript) navigator.clipboard.writeText(note.transcript)
  }

  const handlePlay = () => {
    if (!note.audio_url) return
    const audio = new Audio(note.audio_url)
    audio.onended = () => setIsPlaying(false)
    audio.play()
    setIsPlaying(true)
  }

  return (
    <div className="border border-border rounded-xl overflow-hidden bg-card">
      {/* Header */}
      <motion.button
        onClick={() => setIsOpen(prev => !prev)}
        whileTap={{ scale: 0.99 }}
        transition={{ duration: 0.1 }}
        className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-accent/50 transition-colors"
      >
        <span className={cn(
          'w-2 h-2 rounded-full flex-shrink-0 transition-colors',
          note.transcript ? 'bg-destructive' : 'bg-muted-foreground/30'
        )} />
        <div className="flex-1 min-w-0">
          <p className="text-sm text-foreground truncate">{preview}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{formatTime(note.created_at)}</p>
        </div>
        <span className="text-xs text-muted-foreground flex-shrink-0 mr-1">
          {formatDuration(note.duration_seconds)}
        </span>
        <motion.div
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={{ duration: 0.25, ease: 'easeInOut' }}
        >
          <ChevronDown className="w-4 h-4 text-muted-foreground" />
        </motion.div>
      </motion.button>

      {/* Expanded content */}
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            key="content"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 border-t border-border">
              <p className="text-sm text-muted-foreground leading-relaxed pt-3 pb-4">
                {note.transcript ?? 'Транскрипция недоступна.'}
              </p>
              <div className="flex gap-2">
                {note.audio_url && (
                  <motion.button
                    whileTap={{ scale: 0.95 }}
                    onClick={handlePlay}
                    className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground bg-accent rounded-lg px-3 py-1.5 transition-colors"
                  >
                    <Play className="w-3 h-3" />
                    {isPlaying ? 'Играет...' : 'Слушать'}
                  </motion.button>
                )}
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground bg-accent rounded-lg px-3 py-1.5 transition-colors"
                >
                  <Copy className="w-3 h-3" />
                  Копировать
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  onClick={() => onDelete(note.id)}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-destructive bg-accent rounded-lg px-3 py-1.5 transition-colors ml-auto"
                >
                  <Trash2 className="w-3 h-3" />
                  Удалить
                </motion.button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
