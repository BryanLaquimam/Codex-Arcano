/* Busca direto no aplicativo aberto neste computador. A chave fica só neste navegador, nunca no mundo, então os jogadores não a veem. */
const ID = 'codex-arcano'
const PORTAS = [30778, 30779, 30780]
export class SemConexao extends Error {}

async function achar() {
  for (const p of PORTAS) {
    try { const r = await fetch(`http://127.0.0.1:${p}/ola`, { signal: AbortSignal.timeout(2500) }); if (r.ok && (await r.json()).app === ID) return `http://127.0.0.1:${p}` } catch { /* tenta a próxima */ }
  }
  throw new SemConexao('Não achei o aplicativo. Abra o Codex Arcano neste computador, entre no seu mundo e ligue a Conexão com o Foundry, no botão de tomada do menu.')
}
async function parear(base) {
  const D = foundry.applications.api.DialogV2
  let aviso = 'No aplicativo, clique em Conexão com o Foundry, o botão de tomada no fim do menu. Digite aqui o código que aparece lá.'
  for (;;) {
    const codigo = await D.prompt({ window: { title: 'Conectar ao Codex Arcano' }, content: `<p>${aviso}</p><input type="text" name="codigo" inputmode="numeric" autocomplete="off" maxlength="9" placeholder="000 000" aria-label="Código" autofocus>`, ok: { label: 'Conectar', callback: (_, b) => b.form.elements.codigo.value.replace(/\D/g, '') }, rejectClose: false })
    if (codigo === null || codigo === undefined) return ''
    const r = await fetch(`${base}/parear`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ codigo }) })
    if (r.ok) { const { chave } = await r.json(); await game.settings.set(ID, 'chave', chave); return chave }
    aviso = r.status === 410 ? 'Esse código venceu. No aplicativo, peça um novo e digite aqui.' : 'O código não bateu. Confira no aplicativo e tente de novo.'
  }
}
/** Devolve um leitor já autorizado, ou null se a pessoa desistiu */
export async function conectar() {
  const base = await achar()
  let chave = game.settings.get(ID, 'chave') || await parear(base)
  if (!chave) return null
  const pedir = async (path) => {
    let r = await fetch(base + path, { headers: { Authorization: `Bearer ${chave}` } })
    // A pessoa mandou o aplicativo esquecer este Foundry: pede o código de novo
    if (r.status === 401) { chave = await parear(base); if (!chave) return null; r = await fetch(base + path, { headers: { Authorization: `Bearer ${chave}` } }) }
    if (r.status === 409) throw new SemConexao('O aplicativo está aberto, mas sem nenhum mundo na tela. Entre no seu mundo e tente de novo.')
    if (!r.ok) throw new Error(`${path}: ${r.status}`)
    return r
  }
  return {
    mapas: async () => (await pedir('/mapas'))?.json(),
    extras: async () => (await pedir('/extras'))?.json(),
    imagem: async (nome) => { const r = await pedir('/imagem/' + nome); if (!r) throw new Error('chave'); return r.blob() }
  }
}
