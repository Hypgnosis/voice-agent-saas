// Wakes up the pre-rendered page: same props, so React adopts the HTML.
import { hydrateRoot } from 'react-dom/client';
import App from './App.jsx';

const props = JSON.parse(document.getElementById('site-data').textContent);
hydrateRoot(document.getElementById('site'), <App {...props} />);
