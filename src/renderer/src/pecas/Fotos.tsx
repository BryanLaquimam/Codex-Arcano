import { useEffect, useRef, useState } from 'react'
import { fotosDe, juntarFoto, nomearFoto, tirarFoto, trocarFoto, type Entity } from '@shared/modelo'
import { img, useStore } from '../estado'
import { Mostrar } from '../mostrar'
import { Ampliar } from './Ampliar'
import { Foto } from './Foto'
import { Icone } from './Icone'
import { Face, ImageDrop } from './pecas'
import './fotos.css'

/**
 * As fotos de um item. Clicar numa miniatura só olha; quem troca a foto do item é "Usar como atual".
 * As outras podem ser fases que os jogadores ainda não viram, então só a atual vai para a tela deles.
 */
export function Fotos({ e }: { e: Entity }) {
  const s = useStore()
  const fotos = fotosDe(e), varias = fotos.length > 1
  const [olhada, setOlhada] = useState(e.image)
  const v = fotos.find((f) => f.image === olhada) ?? fotos.find((f) => f.image === e.image) ?? fotos[0]
  const grande = usePronta(s.world.id, v?.image)
  const [feito, setFeito] = useState<{ msg: string; antes: Pick<Entity, 'image' | 'fotos'>; olhava?: string; image?: string; fotos?: Entity['fotos'] }>()
  useEffect(() => { if (!feito) return; const t = window.setTimeout(() => setFeito(undefined), 9000); return () => window.clearTimeout(t) }, [feito])
  const [nova, setNova] = useState<string>()
  const campo = useRef<HTMLInputElement>(null)
  // Acabou de entrar: o nome é a próxima coisa que a pessoa quer escrever
  useEffect(() => { if (nova && nova === v?.image) { campo.current?.focus({ preventScroll: true }); setNova(undefined) } }, [nova, v?.image])

  const juntar = (image: string) => { s.change(e.id, (x) => juntarFoto(x, image)); setOlhada(image); setNova(image) }
  const trocar = (image: string) => { if (!v) return; s.change(e.id, (x) => trocarFoto(x, v.image, image)); setOlhada(image) }
  const mudar = (msg: string, p: Pick<Entity, 'image' | 'fotos'>) => { setFeito({ msg, antes: { image: e.image, fotos: e.fotos }, olhava: v?.image, ...p }); s.change(e.id, p) }

  if (!v) return <div className="retrato"><ImageDrop name={e.name} onImage={(image) => { s.change(e.id, (x) => juntarFoto(x, image)); setOlhada(image) }}><Face e={e} full /><span className="troca">Colocar imagem</span></ImageDrop></div>
  const atual = v.image === e.image
  const nome = v.nome?.trim()
  return (
    <div className="retrato">
      <ImageDrop name={e.name} solta onImage={trocar}><Ampliar image={v.image} name={nome ? `${e.name}, ${nome}` : e.name}><Foto key={grande.image} world={s.world.id} name={grande.image ?? v.image} full />{grande.antes && <img key={'sai-' + grande.antes} className="face ft-sai" src={img(s.world.id, grande.antes)} alt="" draggable={false} onAnimationEnd={grande.limpar} />}</Ampliar></ImageDrop>
      {varias && <>
        <div className="ft-legenda">
          <input ref={campo} className="ft-nome" aria-label="Nome desta foto" placeholder="Nome desta foto" title={nome} maxLength={40} value={v.nome ?? ''} onChange={(x) => s.change(e.id, (o) => nomearFoto(o, v.image, x.target.value))} />
          {atual ? <span className="ft-atual"><Icone n="feito" />Atual</span> : <button className="btn small" title="Passa a ser a foto do item em todo o aplicativo" onClick={() => mudar(`${nome || 'Esta'} agora é a foto atual`, { image: v.image, fotos })}>Usar como atual</button>}
        </div>
        <div className="ft-tira" role="group" aria-label="Fotos deste item">
          {fotos.map((f, i) => <button className="ft-mini" key={f.image} aria-pressed={f === v} aria-label={(f.nome?.trim() || `Foto ${i + 1}`) + (f.image === e.image ? ', atual' : '')} title={f.nome?.trim() || undefined} onClick={() => setOlhada(f.image)}><span><Foto world={s.world.id} name={f.image} />{f.image === e.image && <i className="ft-marca"><svg viewBox="0 0 24 24" aria-hidden><path d="M4 13l5 5L20 6" /></svg></i>}</span><small>{f.nome}</small></button>)}
          <ImageDrop name={e.name} className="ft-mini ft-mais" varias dica="Clique, arraste ou cole outras fotos" onImage={juntar}><span><Icone n="mais" /></span><small>Outra</small></ImageDrop>
        </div>
      </>}
      <ImageDrop name={e.name} className="btn small" onImage={trocar}><Icone n="nota" />Trocar imagem</ImageDrop>
      {!varias && <ImageDrop name={e.name} className="btn small" varias dica="Clique, arraste ou cole outras fotos" onImage={juntar}><Icone n="mais" />Outra foto</ImageDrop>}
      {atual ? <Mostrar small p={{ kind: 'imagem', image: v.image, title: e.name }} what={e.name} /> : <button className="btn small" title="O arquivo continua na pasta imagens" onClick={() => { mudar('Saiu do item. O arquivo continua na pasta imagens', tirarFoto(e, v.image)); setOlhada(e.image) }}><Icone n="fechar" />Tirar do item</button>}
      {feito && e.image === feito.image && e.fotos === feito.fotos && <div className="desfaz" role="status"><span>{feito.msg}</span><button className="btn small" onClick={() => { s.change(e.id, feito.antes); setOlhada(feito.olhava); setFeito(undefined) }}><Icone n="refazer" />Desfazer</button><button className="x" aria-label="Fechar aviso" onClick={() => setFeito(undefined)}><Icone n="fechar" /></button></div>}
    </div>
  )
}
/** Só troca a foto grande depois que a nova está pronta para desenhar: fotos de 4000 pixels não piscam nem travam a tela */
function usePronta(world: string, image?: string) {
  const [v, setV] = useState<{ image?: string; antes?: string }>({ image })
  useEffect(() => {
    if (!image || image === v.image) return
    let vale = true
    const i = new Image()
    i.src = img(world, image)
    const troca = () => { if (vale) setV((o) => ({ image, antes: o.image })) }
    i.decode().then(troca, troca)
    return () => { vale = false }
  }, [world, image, v.image])
  return { ...v, limpar: () => setV((o) => ({ image: o.image })) }
}
