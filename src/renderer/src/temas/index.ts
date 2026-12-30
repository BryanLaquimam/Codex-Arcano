import './fontes.css'
import './livro.css'
import './jogo.css'
import './viajante.css'
import './arte.css'

/**
 * Tema novo = um arquivo .css aqui do lado (tudo dentro de [data-theme='id']) e uma linha nesta lista.
 * As cores e fontes que todo tema precisa definir estão no começo de base.css.
 */
export const THEMES = [
  { id: 'livro', name: 'Livro de fantasia', about: 'Páginas abertas, índice e retratos em moldura' },
  { id: 'jogo', name: 'Menu de videogame', about: 'Inclinado, brilhante e em movimento' },
  { id: 'viajante', name: 'Céu do viajante', about: 'Creme e dourado sobre o céu da noite' },
  { id: 'arte', name: 'Arte em destaque', about: 'Escuro, com a capa do mundo ao fundo' }
]
export const themeOf = (id: string) => (THEMES.some((t) => t.id === id) ? id : THEMES[0].id)
