import { parseBlocks, parseInline } from '@/lib/coach/markdown'

/** "37,5 kg × 10" hoort op één regel. */
const glue = (s: string) => s.replace(/(\d) (?=kg\b)/g, '$1\u00a0').replace(/ × (?=\d)/g, '\u00a0×\u00a0')

const Inline = ({ text }: { text: string }) => parseInline(glue(text)).map((s, i) =>
  s.style === 'b' ? <strong key={i}>{s.text}</strong> : s.style === 'i' ? <em key={i}>{s.text}</em> : s.text)

/** Antwoord van de coach, met kopjes, lijsten en vette cijfers. */
export default function ChatText({ text }: { text: string }) {
  return (
    <div className="chat-text">
      {parseBlocks(text).map((b, i) => {
        if (b.t === 'h') return <h3 key={i}><Inline text={b.text} /></h3>
        if (b.t === 'p') return <p key={i}><Inline text={b.text} /></p>
        const items = b.items.map((it, k) => <li key={k} className={it.deep ? 'deep' : undefined}><Inline text={it.text} /></li>)
        return b.ordered ? <ol key={i} start={b.start}>{items}</ol> : <ul key={i}>{items}</ul>
      })}
    </div>
  )
}
