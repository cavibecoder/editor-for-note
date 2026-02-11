import { useState } from 'react';
import Formatter from './Formatter';
import './App.css';

function App() {
  const [apiKey, setApiKey] = useState(localStorage.getItem('gemini_api_key') || '');

  const handleApiKeyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const key = e.target.value;
    setApiKey(key);
    localStorage.setItem('gemini_api_key', key);
  };

  return (
    <div className="app-container">
      <header className="app-header">
        <h1>note Draft Formatter</h1>
      </header>
      
      <main className="app-main">
        <Formatter apiKey={apiKey} />
      </main>

      <footer className="app-footer">
        <div className="api-key-container">
          <label htmlFor="api-key">Gemini API Key:</label>
          <input
            id="api-key"
            type="password"
            value={apiKey}
            onChange={handleApiKeyChange}
            placeholder="Enter your Gemini API Key"
          />
          <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" className="api-link">Get a free key</a>
        </div>
      </footer>
    </div>
  );
}

export default App;
