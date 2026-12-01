/**
 * Teman curhat: merangkum data tes kepribadian & deep talk menjadi catatan teks
 * yang dikirim ke AI sebagai referensi, supaya sarannya sesuai dengan kalian berdua.
 *
 * Input-nya adalah data yang SUDAH lolos RLS untuk user ini (hook usePersonality/useDeepTalk):
 * hasil tes pasangan hanya ada bila kamu sudah menyelesaikan tes, dan jawaban deep talk
 * pasangan hanya ada untuk pertanyaan yang sudah kamu jawab. Jadi AI tidak pernah tahu
 * lebih banyak daripada yang boleh kamu lihat sendiri di aplikasi.
 */
import type { DeepTalkAnswer, PersonalityResult } from './database.types'
import { ALL_QUESTIONS, TOPICS, questionStatus, STATUS_LABEL } from './deeptalk'
import { TYPE_PROFILES, isTypeCode, pairInsights } from './personality'

export const CURHAT_NOTES_MAX = 9000
const ANSWER_MAX = 400

type Person = { userId: string; name: string }

export type CurhatNotesInput = {
  me: Person
  partner: Person | null
  personality?: { results: PersonalityResult[]; completedBy: string[] } | null
  deeptalk?: { answers: DeepTalkAnswer[]; answered: Set<string> } | null
}

const cut = (text: string, max = ANSWER_MAX) => {
  const t = text.replace(/\s+/g, ' ').trim()
  return t.length > max ? `${t.slice(0, max - 1)}…` : t
}

function typeBlock(label: string, code: string, detailed: boolean): string[] {
  if (!isTypeCode(code)) return []
  const p = TYPE_PROFILES[code]
  const lines = [`${label}: ${code} — ${p.nickname}. ${p.summary}`, `  Merasa dicintai lewat: ${p.feelsLoved}`]
  lines.push(`  Saat marah: ${p.whenAngry.behavior}`)
  if (detailed) {
    lines.push(`  Cara menghadapinya saat marah: ${p.whenAngry.doThis} Hindari: ${p.whenAngry.dontDoThis}`)
    if (p.approach.length) lines.push(`  Cara mendekatinya: ${p.approach.slice(0, 3).join('; ')}`)
    if (p.watchouts.length) lines.push(`  Hal yang perlu dimaklumi: ${p.watchouts.slice(0, 3).join('; ')}`)
    lines.push(`  Gaya komunikasi: ${p.domesticLifestyle.commStyle}`)
    lines.push(`  Soal uang: ${p.domesticLifestyle.financialTendency}`)
    lines.push(`  Dengan keluarga/mertua: ${p.socialAndInLaws.style}`)
  } else {
    lines.push(`  Titik rawan diri sendiri: ${p.watchouts.slice(0, 2).join('; ')}`)
  }
  return lines
}

/** Catatan ringkas (teks polos) untuk system prompt. Kosong bila belum ada data apa pun. */
export function buildCurhatNotes({ me, partner, personality, deeptalk }: CurhatNotesInput): string {
  const out: string[] = []
  const partnerName = partner?.name ?? 'pasangan'

  // --- Tes kepribadian ---
  if (personality) {
    const mine = personality.results.find((r) => r.user_id === me.userId)
    const theirs = partner ? personality.results.find((r) => r.user_id === partner.userId) : undefined
    const partnerDone = partner ? personality.completedBy.includes(partner.userId) : false
    const section: string[] = []
    if (mine) section.push(...typeBlock(`${me.name} (user)`, mine.type_code, false))
    if (theirs) section.push(...typeBlock(partnerName, theirs.type_code, true))
    if (mine && theirs && isTypeCode(mine.type_code) && isTypeCode(theirs.type_code)) {
      section.push('Dinamika kalian berdua:')
      for (const i of pairInsights(mine.type_code, theirs.type_code)) section.push(`  - ${i.title}: ${i.tip}`)
    }
    if (!mine && partnerDone) section.push(`${partnerName} sudah mengerjakan tes kepribadian, ${me.name} belum (hasil ${partnerName} baru terbuka setelah ${me.name} mengerjakan).`)
    if (!mine && !partnerDone) section.push('Belum ada yang mengerjakan tes kepribadian.')
    if (mine && partner && !partnerDone) section.push(`${partnerName} belum mengerjakan tes kepribadian.`)
    if (section.length) out.push('[Tes kepribadian]', ...section)
  }

  // --- Deep talk ---
  if (deeptalk) {
    const section: string[] = []
    let waiting = 0
    for (const topic of TOPICS) {
      const rows: string[] = []
      for (const q of topic.questions) {
        const mineRow = deeptalk.answers.find((a) => a.user_id === me.userId && a.question_id === q.id)
        const theirRow = partner ? deeptalk.answers.find((a) => a.user_id === partner.userId && a.question_id === q.id) : undefined
        const partnerAnswered = partner ? deeptalk.answered.has(`${partner.userId}:${q.id}`) : false
        if (!mineRow) {
          if (partnerAnswered) waiting++
          continue
        }
        const status = questionStatus({
          mineAnswered: true,
          partnerAnswered,
          mineAlignment: mineRow.alignment,
          partnerAlignment: theirRow?.alignment ?? null,
        })
        rows.push(`  T: ${q.text}`)
        rows.push(`    ${me.name}: ${cut(mineRow.answer)}`)
        if (theirRow) rows.push(`    ${partnerName}: ${cut(theirRow.answer)}`)
        rows.push(`    Status: ${STATUS_LABEL[status]}`)
      }
      if (rows.length) section.push(`${topic.title}:`, ...rows)
    }
    if (waiting) section.push(`Ada ${waiting} jawaban deep talk ${partnerName} yang belum dibuka karena ${me.name} belum menjawab pertanyaannya.`)
    if (section.length) out.push('[Deep talk — visi & nilai]', ...section)
    else if (ALL_QUESTIONS.length) out.push('[Deep talk]', 'Belum ada pertanyaan deep talk yang dijawab.')
  }

  const text = out.join('\n')
  return text.length > CURHAT_NOTES_MAX ? `${text.slice(0, CURHAT_NOTES_MAX - 1)}…` : text
}
