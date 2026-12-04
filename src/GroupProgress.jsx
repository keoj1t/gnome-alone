import { useState } from 'react'
import Modal from './Modal.jsx'
import { api } from './api.js'

export default function GroupProgress({ group, onRefresh }) {
  const [confirm, setConfirm] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('')
  const { bought, received, total, prepared } = group.progress
  const charged = group.drawn && total > 0 && bought === total
  const delivered = charged && received === total
  const percent = total ? Math.min(100, (bought / total * 90) + (received / total * 10)) : 0
  return <div className={'card factory-progress' + (charged ? ' charged' : '') + (delivered ? ' delivered' : '')}>
    <div className="row"><div className="stat"><b>{bought} / {total}</b><span>куплено</span></div><div className="stat"><b>{received} / {total}</b><span>получено</span></div></div>
    <div className="factory-meter" role="progressbar" aria-label="Прогресс фабрики" aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: percent + '%' }} /></div>
    <p className="factory-state">{delivered ? 'DELIVERED TO THE FACTORY' : group.revealed ? 'DELIVERING THE GIFTS' : charged ? 'FACTORY CHARGED — READY TO DELIVER' : 'LOADING THE GIFT FACTORY'}</p>
    {charged && !group.revealed && <p className="sub">Все подарки куплены. Подготовлено историй: {prepared} / {total}.</p>}
    {group.owner && charged && !group.revealed && <button className="btn iv" onClick={() => setConfirm(true)} disabled={busy || prepared !== total || new Date(group.gift_at) > new Date()}>Начать анонс подарков</button>}
    {group.revealed && !delivered && <p className="sub">Ждём, когда все завершат историю вручения.</p>}
    {confirm && <Modal title="Анонс подарков" onClose={() => setConfirm(false)}><p className="sub">Сейчас участники узнают своих Сант и увидят их персонажей. После истории вручения подарок отметится полученным.</p>{error && <p role="alert">{error}</p>}<button className="btn iv" disabled={busy} onClick={async () => { setBusy(true); try { await api(`/groups/${group.id}/announce`, 'POST'); setConfirm(false); await onRefresh() } catch (e) { setError(e.message) } finally { setBusy(false) } }}>Запустить анонс</button></Modal>}
  </div>
}
