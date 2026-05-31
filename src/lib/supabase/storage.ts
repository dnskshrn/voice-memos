import { createClient } from './client'

const BUCKET = 'audio'

export async function uploadAudio(blob: Blob, filename: string): Promise<string> {
  const supabase = createClient()
  const { error } = await supabase.storage.from(BUCKET).upload(filename, blob, {
    contentType: blob.type,
    upsert: false,
  })

  if (error) throw error

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(filename)
  return data.publicUrl
}

export async function deleteAudio(filename: string): Promise<void> {
  const supabase = createClient()
  const { error } = await supabase.storage.from(BUCKET).remove([filename])
  if (error) throw error
}
