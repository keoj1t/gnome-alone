import { useEffect, useRef, useState } from 'react'
import Modal from './Modal.jsx'
import Character from './Character.jsx'
import { api } from './api.js'

export function GiftComposer({ group, onSent }) {
  const [title, setTitle] = useState(''), [image, setImage] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState(''), [sent, setSent] = useState(false)
  useEffect(() => {
    let active = true
    api(`/groups/${group.id}/delivery/outgoing`).then(d => { if (active && d) { setTitle(d.title); setImage(d.image); setSent(d.opened) } }).catch(() => {})
    return () => { active = false }
  }, [group.id])
  return <details className="card gift-compose"><summary>Подготовить историю подарка</summary><p className="sub">Фото или название и ваш персонаж появятся у получателя только после анонса. Покупку отметьте отдельной кнопкой ниже.</p><form onSubmit={async e => { e.preventDefault(); setBusy(true); setError(''); try { await api(`/groups/${group.id}/delivery`, 'PUT', { title, image, round: group.round }); await onSent(); setError('История сохранена для анонса!') } catch (e) { setError(e.message) } finally { setBusy(false) } }}>
    {group.recipient.wishlist.length > 0 && <select aria-label="Подарок из вишлиста" defaultValue="" onChange={e => { if (e.target.value !== '') { const i = group.recipient.wishlist[Number(e.target.value)]; setTitle(i.t); setImage(i.image || '') } }}><option value="">Выбрать из вишлиста</option>{group.recipient.wishlist.map((i, k) => <option key={k} value={k}>{i.t}</option>)}</select>}
    <input required maxLength={200} aria-label="Название подарка" placeholder="Название подарка" value={title} disabled={sent || group.revealed} onChange={e => setTitle(e.target.value)} /><input type="url" aria-label="Фото подарка" placeholder="Ссылка на фото (необязательно)" value={image} disabled={sent || group.revealed} onChange={e => setImage(e.target.value)} />{error && <p role="status" className="sub">{error}</p>}<button className="btn iv" disabled={busy || sent || group.revealed}>{group.revealed ? 'Подарок уже объявлен' : 'Сохранить для анонса'}</button>
  </form></details>
}

export default function GiftExperience({ group, onOpened }) {
  const [story, setStory] = useState(null), [phase, setPhase] = useState(0), [error, setError] = useState(''), shown = useRef(new Set())
  async function show() { try { setError(''); const d = await api(`/groups/${group.id}/delivery/incoming`); if (d) { setStory(d); setPhase(0) } } catch (e) { setError(e.message) } }
  useEffect(() => {
    const key = `${group.id}:${group.round}:${group.revealed}`
    if (!group.gift_available || group.gift_opened || shown.current.has(key)) return
    shown.current.add(key); show()
  }, [group.id, group.round, group.revealed, group.gift_available, group.gift_opened])
  async function close() { try { if (phase === 1) await api(`/groups/${group.id}/delivery/open`, 'POST', { round: group.round }); setStory(null); await onOpened() } catch (e) { setError(e.message); if (e.status === 409 || e.status === 404) { setStory(null); await onOpened() } } }
  return <>{group.gift_available && <button className="btn iv" onClick={show}>🎁 {group.gift_opened ? 'Посмотреть историю подарка' : 'Вам подарок — открыть'}</button>}{error && <p role="alert" className="flow-error">{error}</p>}
    {story && <Modal title="Особая доставка" onClose={() => setStory(null)}><div className={'gift-story phase-' + phase}>
      {phase === 0 ? <><span className="flow-eyebrow">ГДЕ-ТО НА СЕВЕРЕ…</span><h1>Один гном приготовил кое-что для вас.</h1><div className="story-traveller"><Character value={story.character} size={150} /></div><p className="sub">Он прошёл через снежный лес и нашёл вашу дверь.</p><button className="btn iv" onClick={() => setPhase(1)}>Кто там? →</button></> : <><h1>{story.anonymous ? 'Твой Тайный Санта' : story.giver_name}</h1><div className="story-handover"><Character value={story.character} size={160} giving /><div className="story-present">{story.image && <img src={story.image} alt={story.title} onError={e => { e.currentTarget.style.display = 'none' }} />}<strong>{story.title}</strong></div></div><p className="sub">{story.anonymous ? 'Имя и настоящий персонаж скрыты до раскрытия пар.' : 'Вот кто подготовил этот подарок для вас!'}</p><button className="btn iv" onClick={close}>Спасибо! ✨</button></>}
    </div></Modal>}
  </>
}
