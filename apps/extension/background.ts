import { Storage } from '@plasmohq/storage';

const storage = new Storage();

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.action === 'CAPTURE_SCREENSHOT') {
    handleScreenshot(sendResponse);
    return true;
  }

  if (message.action === 'START_TAB_CAPTURE') {
    handleTabCapture(sendResponse);
    return true;
  }

  if (message.action === 'GET_ACTIVE_TAB') {
    handleGetActiveTab(sendResponse);
    return true;
  }

  if (message.action === 'FETCH_PROJECTS') {
    handleFetchProjects(sendResponse);
    return true;
  }

  return false;
});

async function handleScreenshot(
  sendResponse: (response: { success: boolean; dataUrl?: string; error?: string }) => void,
) {
  try {
    const dataUrl = await chrome.tabs.captureVisibleTab({ format: 'png' });
    sendResponse({ success: true, dataUrl });
  } catch (error) {
    sendResponse({
      success: false,
      error: error instanceof Error ? error.message : 'Screenshot capture failed',
    });
  }
}

async function handleTabCapture(
  sendResponse: (response: { success: boolean; streamId?: string; error?: string }) => void,
) {
  try {
    const tab = await getActiveTab();
    if (!tab?.id) {
      sendResponse({ success: false, error: 'No active tab found' });
      return;
    }

    const streamId = await new Promise<string>((resolve, reject) => {
      chrome.tabCapture.getMediaStreamId({ targetTabId: tab.id }, id => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
        } else {
          resolve(id);
        }
      });
    });
    sendResponse({ success: true, streamId });
  } catch (error) {
    sendResponse({
      success: false,
      error: error instanceof Error ? error.message : 'Tab capture failed',
    });
  }
}

async function handleGetActiveTab(
  sendResponse: (response: { success: boolean; tabId?: number; error?: string }) => void,
) {
  try {
    const tab = await getActiveTab();
    if (!tab?.id) {
      sendResponse({ success: false, error: 'No active tab found' });
      return;
    }
    sendResponse({ success: true, tabId: tab.id });
  } catch (error) {
    sendResponse({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to get active tab',
    });
  }
}

async function getActiveTab(): Promise<chrome.tabs.Tab | undefined> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function handleFetchProjects(
  sendResponse: (response: { success: boolean; projects?: any[]; error?: string }) => void,
) {
  try {
    const apiKey = await storage.get('tracker_api_key');
    if (!apiKey) {
      await storage.set('projects', []);
      sendResponse({ success: false, error: 'No API key' });
      return;
    }
    const apiUrl = process.env.PLASMO_PUBLIC_API_URL || 'http://localhost:3001';
    const res = await fetch(`${apiUrl}/api/projects`, {
      headers: {
        'X-API-Key': apiKey,
      },
    });
    if (!res.ok) {
      await storage.set('projects', []);
      if (res.status === 403) {
        sendResponse({ success: true, projects: [] });
        return;
      }
      throw new Error(`Fetch failed: ${res.status}`);
    }
    const projects = await res.json();
    await storage.set('projects', projects);
    sendResponse({ success: true, projects });
  } catch (error) {
    await storage.set('projects', []);
    sendResponse({ success: false, error: error instanceof Error ? error.message : 'Fetch failed' });
  }
}
