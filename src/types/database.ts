export type Note = {
  id: string
  created_at: string
  duration_seconds: number
  transcript: string | null
  audio_url: string | null
  title: string | null
}

export type NoteInsert = Omit<Note, 'id' | 'created_at'>
