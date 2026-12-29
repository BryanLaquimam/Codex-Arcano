import { createRoot } from 'react-dom/client'
import './base.css'
import { App } from './App'
import type { Api } from '../../preload'

declare global { interface Window { api: Api } }
createRoot(document.getElementById('root')!).render(<App />)
