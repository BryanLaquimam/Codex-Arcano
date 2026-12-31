import { colorVars } from '../temas/cor'
import { useState, type CSSProperties } from 'react'
import type { World } from '@shared/modelo'
import { img, plain, saveWorldNow, saveWorldSoon } from '../estado'
import { Atualizar } from '../pecas/Atualizar'
import { Confirm, Modal } from '../pecas/pecas'
import { TamanhoDaLetra } from '../pecas/Letra'
import { Icone } from '../pecas/Icone'
import { TrazerPasta } from '../pecas/Pasta'
import { EditarMundo, ThemePick } from '../pecas/Mundo'
import { Janela } from '../pecas/Janela'
import { useVivo, Vivo } from '../pecas/Vivo'
import { themeOf, THEMES } from '../temas'
import logo from '../logo.svg?no-inline'

const LAST = 'ultimo-mundo', LOBBY = 'tema-inicial'
/** A tela inicial não é de nenhum mundo: ela segue o último aberto, ou o tema escolhido para este computador */
export const remember = (w: World) => localStorage.setItem(LAST, w.id)
export function Mundos({ worlds: guardados, reload, onOpen, say }: { worlds: World[]; reload: () => Promise<void>; onOpen: (w: World) => void; say: (m: string, bad?: boolean) => void }) {
  const [making, setMaking] = useState(false)
  const [gone, setGone] = useState<World | null>(null)
  const [edit, setEdit] = useState<World | null>(null)
  // A lista atrás da janela já mostra o mundo como ele está ficando
  const worlds = edit ? guardados.map((x) => (x.id === edit.id ? edit : x)) : guardados
  const mudar = (x: World) => { setEdit(x); saveWorldSoon(x, (e) => say(`Não consegui salvar o mundo: ${plain(e)}`, true)) }
  // Só fecha depois de gravar e reler: ninguém abre o mundo com os dados de antes
  const pronto = async () => { await saveWorldNow(); await reload(); setEdit(null) }
  const [w, setW] = useState({ name: '', tagline: '', system: '', theme: THEMES[0].id, color: '#d9a441' })
  const [cover, setCover] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [look, setLook] = useState(false)
  const [folder, setFolder] = useState(false)
  const [alive, setAlive] = useVivo()
  const [fixed, setFixed] = useState(() => localStorage.getItem(LOBBY) ?? '')
  const fix = (t: string) => { localStorage.setItem(LOBBY, t); setFixed(t) }
  const last = worlds.find((x) => x.id === localStorage.getItem(LAST)) ?? worlds[0]
  const theme = fixed ? themeOf(fixed) : last ? themeOf(last.theme) : 'arte'
  const bring = async () => {
    setBusy(true)
    try { const n = await window.api.bringWorld(); if (n) { await reload(); say(`${n.name} entrou na lista`) } } catch (e) { say(plain(e), true) } finally { setBusy(false) }
  }
  const make = async () => {
    setBusy(true)
    try {
      let n = await window.api.createWorld(w)
      if (cover) {
        try { n = { ...n, cover: await window.api.addImage(n.id, 'capa', new Uint8Array(await cover.arrayBuffer())) }; await window.api.saveWorld(n) } catch (e) { say(`O mundo foi criado, mas a capa não entrou: ${plain(e)}`, true) }
      }
      await reload()
      onOpen(n)
    } catch (e) { say(plain(e), true) } finally { setBusy(false) }
  }
  return (
    <Janela theme={theme} style={colorVars(last?.color ?? '#d9a441')}>
    <div className={`app lobby${alive ? '' : ' parado'}`} data-theme={theme} style={{ ...colorVars(last?.color ?? '#d9a441'), '--capa': last?.cover ? `url("${img(last.id, last.cover)}")` : 'none' } as CSSProperties}>
    <Vivo on={alive} />
    <main className="main mundos">
      <header><div className="logo"><img src={logo} alt="" /><h1>{worlds.length ? 'Seus mundos' : 'Codex Arcano'}</h1></div><div className="chips"><button className="btn" onClick={() => setLook(true)}><Icone n="aparencia" />Aparência</button><button className="btn" disabled={busy} onClick={() => void bring()}><Icone n="pasta" />Trazer mundo</button><button className="btn" onClick={() => setFolder(true)}><Icone n="pasta" />Trazer uma pasta</button>{worlds.length > 0 && <button className="btn primary" onClick={() => setMaking(true)}><Icone n="mais" />Criar mundo</button>}</div></header>
      {worlds.length === 0 ? (
        <div className="zero"><h2>Todo mundo começa com um nome.</h2><p>Crie o primeiro e vá colocando gente, lugares e histórias dentro dele. Fica tudo guardado só neste computador.</p><button className="btn primary big" onClick={() => setMaking(true)}>Criar meu primeiro mundo</button></div>
      ) : (
        <div className="planetas">
          {worlds.map((x) => (
            <article key={x.id} style={colorVars(x.color)}>
              <button className="porta" onClick={() => onOpen(x)}>{x.cover ? <img src={img(x.id, x.cover)} alt="" /> : <span className="semcapa">{x.name.slice(0, 1)}</span>}<span className="nome"><strong>{x.name}</strong><span>{x.tagline || x.system || 'Sem descrição ainda'}</span></span></button>
              <div className="chips"><button className="btn small" aria-label={`Editar ${x.name}`} onClick={() => setEdit(x)}><Icone n="nota" />Editar</button><button className="btn small" onClick={() => void window.api.showFolder(x.id)}><Icone n="pasta" />Abrir pasta</button><button className="btn small perigo" onClick={() => setGone(x)}><Icone n="excluir" />Excluir</button></div>
            </article>
          ))}
        </div>
      )}
      <Atualizar />
      {folder && <TrazerPasta worlds={worlds} say={say} onClose={() => setFolder(false)} onDone={(n) => { setFolder(false); void reload(); onOpen(n) }} />}
      {making && (
        <Modal title="Criar mundo" onClose={() => setMaking(false)} wide>
          <form onSubmit={(e) => { e.preventDefault(); if (w.name.trim() && !busy) void make() }}>
            <div className="duo"><label>Nome<input className="input" autoFocus value={w.name} onChange={(e) => setW({ ...w, name: e.target.value })} /></label><label>Sistema de regras<input className="input" placeholder="D&D 5e, Ordem Paranormal…" value={w.system} onChange={(e) => setW({ ...w, system: e.target.value })} /></label></div>
            <label>Em uma frase<input className="input" value={w.tagline} onChange={(e) => setW({ ...w, tagline: e.target.value })} /></label>
            <div className="duo"><div><span className="rotulo">Capa</span><label className="drop btn">{cover?.name ?? 'Escolher imagem'}<input type="file" aria-label="Capa" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" onChange={(e) => setCover(e.target.files?.[0] ?? null)} /></label></div><label>Cor<input className="input cor" type="color" value={w.color} onChange={(e) => setW({ ...w, color: e.target.value })} /></label></div>
            <div className="rotulo">Tema</div><ThemePick value={w.theme} onChange={(theme) => setW({ ...w, theme })} />
            <footer><button type="button" className="btn" onClick={() => setMaking(false)}>Cancelar</button><button className="btn primary" disabled={!w.name.trim() || busy}>Criar mundo</button></footer>
          </form>
        </Modal>
      )}
      {look && (
        <Modal title="Aparência desta tela" onClose={() => setLook(false)} wide>
          <ThemePick value={theme} onChange={fix} />
          <label className="check"><input type="checkbox" checked={!fixed} onChange={(e) => fix(e.target.checked ? '' : theme)} /> Seguir o tema do último mundo aberto</label>
          <label className="check"><input type="checkbox" checked={alive} onChange={(e) => setAlive(e.target.checked)} /> Fundo animado neste computador</label>
          <p className="mute">Isto muda só esta tela. O tema de cada mundo fica no Editar dele.</p>
          <TamanhoDaLetra />
        </Modal>
      )}
      {edit && <EditarMundo title="Editar mundo" world={edit} onChange={mudar} onClose={() => void pronto()} guardar={async (name, f) => { try { return await window.api.addImage(edit.id, name, new Uint8Array(await f.arrayBuffer())) } catch (e) { say(plain(e), true); return undefined } }} />}
      {gone && <Confirm title={`Excluir ${gone.name}?`} text="O mundo inteiro vai para a Lixeira do computador. Dá para restaurar de lá." ok="Mandar para a Lixeira" onClose={() => setGone(null)} onYes={() => void window.api.trashWorld(gone.id).then(reload).catch((e) => say(plain(e), true))} />}
    </main>
    </div>
    </Janela>
  )
}
