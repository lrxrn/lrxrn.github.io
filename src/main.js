import './lib/monitoring.js'
import '@fontsource-variable/lexend'
import './styles/global.css'
import App from './App.svelte'
import { mount } from 'svelte'

const app = mount(App, {
  target: document.getElementById('app'),
})

export default app
