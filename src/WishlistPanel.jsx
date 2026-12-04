import { useState } from 'react'
import Modal from './Modal.jsx'
import WishProduct, { ProductImport, ManualProductFields } from './WishProduct.jsx'
import { api } from './api.js'

export default function WishlistPanel({ group, ownerId, avoid, setAvoid, onSave, saveAvoid }) {
  const key = `wishlist-fold-${ownerId}-${group.id}`
  const [open, setOpen] = useState(() => localStorage.getItem(key) !== 'closed'), [adding, setAdding] = useState(false), [mode, setMode] = useState('import')
  const [item, setItem] = useState({ t: '', c: '', l: '' }), [busy, setBusy] = useState(false), [error, setError] = useState('')
  async function run(fn) { if (busy) return; setBusy(true); setError(''); try { await fn() } catch (e) { setError(e.message) } finally { setBusy(false) } }
  const add = async product => { await onSave([...group.wishlist, product]); setAdding(false); setItem({ t: '', c: '', l: '' }) }
  return <>
    <div className="wishlist-heading"><button className="wish-fold" aria-expanded={open} onClick={() => { setOpen(!open); localStorage.setItem(key, open ? 'closed' : 'open') }}>Мои желания <span>{group.wishlist.length}</span> <small>{open ? '⌃' : '⌄'}</small></button><button className="small-add" aria-label="Добавить желание" disabled={group.wishlist.length >= 50} onClick={() => { setError(''); setAdding(true) }}>+</button></div>
    {error && !adding && <p role="alert">{error}</p>}
    {open && <div className="card wishlist-list">{group.wishlist.length ? group.wishlist.map((item, i) => <div key={i}><WishProduct item={item} /><button className="wish-delete" disabled={busy} onClick={() => run(() => onSave(group.wishlist.filter((_, j) => i !== j)))}>Удалить</button></div>) : <p className="sub">Нажмите +, чтобы добавить первое желание.</p>}</div>}
    <h2>Что не дарить</h2><div className="card"><textarea value={avoid} onChange={e => setAvoid(e.target.value)} /><button className="btn iv" onClick={saveAvoid}>Сохранить</button></div>
    {adding && <Modal title="Новое желание" onClose={() => { if (!busy) setAdding(false) }}><div className="sw"><button className={mode === 'import' ? 'on' : ''} onClick={() => setMode('import')}>Ссылка или артикул</button><button className={mode === 'manual' ? 'on' : ''} onClick={() => setMode('manual')}>Вручную</button></div>
      {error && <p className="flow-error" role="alert">{error}</p>}
      {mode === 'import' ? <ProductImport api={api} onAdd={add} busy={busy} run={run} /> : <form onSubmit={e => { e.preventDefault(); run(() => add(item)) }}>{[['t', 'Название'], ['c', 'Комментарий, размер'], ['l', 'Ссылка (необязательно)']].map(([key, label]) => <input key={key} required={key === 't'} aria-label={label} placeholder={label} type={key === 'l' ? 'url' : 'text'} value={item[key]} onChange={e => setItem({ ...item, [key]: e.target.value })} />)}<ManualProductFields item={item} onChange={setItem} /><button className="btn iv" disabled={busy}>Добавить в вишлист</button></form>}
    </Modal>}
  </>
}
