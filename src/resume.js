import './lib/monitoring.js';
import '@fontsource-variable/lexend';
import './styles/global.css';
import './styles/resume.css';
import './stores/theme.js'; // sets data-theme, same as the main page
import { readPage, toPdf } from './lib/resume-pdf.js';

// the PDF is made here, from the page as it stands; nothing is sent anywhere
document.querySelector('.pill').addEventListener('click', () => {
  try {
    const url = URL.createObjectURL(new Blob([toPdf(readPage(document.querySelector('.doc')), document.title)], { type: 'application/pdf' }));
    Object.assign(document.createElement('a'), { href: url, download: `${document.title}.pdf` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (e) {
    console.error(e);
    print(); // the print styles give the same resume through "Save as PDF"
  }
});
