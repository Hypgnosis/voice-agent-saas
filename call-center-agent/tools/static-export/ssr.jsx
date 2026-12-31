import { renderToString } from 'react-dom/server';
import App from './App.jsx';

export function render(props) {
    return renderToString(<App {...props} />);
}
