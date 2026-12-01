import { describe, expect, it } from 'vitest'
import { buildCurhatNotes, CURHAT_NOTES_MAX } from './curhatContext'
import type { DeepTalkAnswer, PersonalityResult } from './database.types'

const me = { userId: 'u-me', name: 'Rina' }
const partner = { userId: 'u-p', name: 'Dimas' }

const result = (user_id: string, type_code: string): PersonalityResult => ({
  wedding_id: 'w',
  user_id,
  type_code,
  scores: { E: 0, S: 0, T: 0, J: 0 },
  answers: {},
  completed_at: '2026-11-01T00:00:00Z',
})

const answer = (user_id: string, question_id: string, text: string, alignment: DeepTalkAnswer['alignment'] = null): DeepTalkAnswer => ({
  wedding_id: 'w',
  user_id,
  question_id,
  answer: text,
  alignment,
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
})

describe('buildCurhatNotes', () => {
  it('kosong bila belum ada data yang dimuat', () => {
    expect(buildCurhatNotes({ me, partner, personality: null, deeptalk: null })).toBe('')
  })

  it('memakai tipe kedua pihak beserta dinamika pasangan', () => {
    const notes = buildCurhatNotes({
      me,
      partner,
      personality: { results: [result('u-me', 'ENFP'), result('u-p', 'ISTJ')], completedBy: ['u-me', 'u-p'] },
    })
    expect(notes).toContain('Rina (user): ENFP')
    expect(notes).toContain('Dimas: ISTJ')
    expect(notes).toContain('Cara menghadapinya saat marah')
    expect(notes).toContain('Dinamika kalian berdua')
  })

  it('tidak menebak tipe pasangan yang belum terbuka', () => {
    const notes = buildCurhatNotes({ me, partner, personality: { results: [], completedBy: ['u-p'] } })
    expect(notes).toContain('Dimas sudah mengerjakan tes kepribadian, Rina belum')
    expect(notes).not.toMatch(/Dimas: [EI][SN][TF][JP]/)
  })

  it('menyertakan jawaban deep talk keduanya dan status kesepakatan', () => {
    const notes = buildCurhatNotes({
      me,
      partner,
      deeptalk: {
        answers: [answer('u-me', 'uang_kelola', 'Digabung semua', 'berbeda'), answer('u-p', 'uang_kelola', 'Dipisah saja', 'sejalan')],
        answered: new Set(['u-me:uang_kelola', 'u-p:uang_kelola', 'u-p:uang_utang']),
      },
    })
    expect(notes).toContain('Rina: Digabung semua')
    expect(notes).toContain('Dimas: Dipisah saja')
    expect(notes).toContain('Status: Berbeda')
    expect(notes).toContain('1 jawaban deep talk Dimas yang belum dibuka')
  })

  it('dibatasi panjangnya', () => {
    const long = 'x'.repeat(2000)
    const answers = Array.from({ length: 30 }, (_, i) => answer('u-me', `q${i}`, long))
    const notes = buildCurhatNotes({
      me,
      partner,
      personality: { results: [result('u-me', 'ENFP'), result('u-p', 'ISTJ')], completedBy: ['u-me', 'u-p'] },
      deeptalk: { answers, answered: new Set() },
    })
    expect(notes.length).toBeLessThanOrEqual(CURHAT_NOTES_MAX)
  })
})
