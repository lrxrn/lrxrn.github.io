import './lib/monitoring.js';
import '@fontsource-variable/lexend';
import './styles/global.css';
import './stores/theme.js'; // sets data-theme, same as the main page
import NowPlaying from './components/NowPlaying.svelte';
import { mount } from 'svelte';

export default mount(NowPlaying, { target: document.getElementById('app') });
