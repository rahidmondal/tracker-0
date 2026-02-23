import { useStorage } from '@plasmohq/storage/hook';
import { useState } from 'react';
import './style.css';

function IndexPopup() {
  const [view, setView] = useState<'report' | 'settings'>('report');
  const [apiKey, setApiKey] = useStorage('tracker_api_key', '');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  const handleSendReport = async () => {
    if (!apiKey) {
      alert('Please set your API Key in settings first!');
      setView('settings');
      return;
    }

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

      if (!tab?.id) {
        alert('Could not identify the active tab.');
        return;
      }

      chrome.tabs.sendMessage(tab.id, { action: 'GET_PAGE_DATA' }, response => {
        if (chrome.runtime.lastError) {
          alert('Please refresh the webpage before reporting a bug so that the tracker can initialize. ');
          console.error('Content script not responding:', chrome.runtime.lastError);
          return;
        }

        const fullPayload = {
          title,
          description,
          ...response,
          apiKey,
        };

        console.log('🚀 Final Payload for API:', fullPayload);
        alert('Data captured! Check console for payload.');
      });
    } catch (error) {
      console.error('Failed to capture page data:', error);
    }
  };
  return (
    <div className="popup-container">
      <header>
        <h1>Tracker-0</h1>
        <button className="icon-btn" onClick={() => setView(view === 'report' ? 'settings' : 'report')}>
          {view === 'report' ? '⚙️' : '🏠'}
        </button>
      </header>

      {view === 'report' ? (
        <>
          <div className="form-group">
            <label>Bug Title</label>
            <input placeholder="What's broken?" value={title} onChange={e => setTitle(e.target.value)} />
          </div>

          <div className="form-group">
            <label>Description</label>
            <textarea
              placeholder="Steps to reproduce or details..."
              value={description}
              onChange={e => setDescription(e.target.value)}
            />
          </div>

          <button className="btn-submit" onClick={handleSendReport}>
            Send Bug Report
          </button>
        </>
      ) : (
        <>
          <div className="form-group">
            <label>API Configuration</label>
            <p className="settings-info">Enter your API key from the dashboard to authenticate your reports.</p>
            <input type="password" placeholder="tk0_..." value={apiKey} onChange={e => setApiKey(e.target.value)} />
          </div>
          <button className="btn-submit" onClick={() => setView('report')}>
            Save & Return
          </button>
        </>
      )}

      <div className="footer-link">v0.0.1</div>
    </div>
  );
}

export default IndexPopup;
