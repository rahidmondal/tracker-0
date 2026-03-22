import { Storage } from '@plasmohq/storage';
import type { ConsoleLog, NetworkLog } from '@tracker-0/shared';

const storage = new Storage();

const tabLogs = new Map<number, { consoleLogs: ConsoleLog[]; networkLogs: (NetworkLog & { _requestId?: string; _startTime?: number })[] }>();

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

  if (message.action === 'START_DEBUGGER') {
    handleStartDebugger(message.tabId, sendResponse);
    return true;
  }

  if (message.action === 'STOP_DEBUGGER') {
    handleStopDebugger(message.tabId, sendResponse);
    return true;
  }

  if (message.action === 'GET_DEBUGGER_LOGS') {
    handleGetDebuggerLogs(message.tabId, sendResponse);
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

async function handleStartDebugger(
  tabId: number,
  sendResponse: (response: { success: boolean; error?: string }) => void
) {
  try {
    await new Promise<void>((resolve, reject) => {
      chrome.debugger.attach({ tabId }, '1.3', () => {
        if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
        else resolve();
      });
    });

    await new Promise<void>((resolve, reject) => {
      chrome.debugger.sendCommand({ tabId }, 'Network.enable', {}, () => {
        if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
        else resolve();
      });
    });

    await new Promise<void>((resolve, reject) => {
      chrome.debugger.sendCommand({ tabId }, 'Runtime.enable', {}, () => {
        if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
        else resolve();
      });
    });

    tabLogs.set(tabId, { consoleLogs: [], networkLogs: [] });
    sendResponse({ success: true });
  } catch (error) {
    sendResponse({ success: false, error: error instanceof Error ? error.message : 'Debugger attach failed' });
  }
}

async function handleStopDebugger(
  tabId: number,
  sendResponse: (response: { success: boolean; error?: string }) => void
) {
  try {
    await new Promise<void>((resolve, reject) => {
      chrome.debugger.detach({ tabId }, () => {
        if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
        else resolve();
      });
    });
    tabLogs.delete(tabId);
    sendResponse({ success: true });
  } catch (error) {
    tabLogs.delete(tabId);
    sendResponse({ success: false, error: error instanceof Error ? error.message : 'Debugger detach failed' });
  }
}

function handleGetDebuggerLogs(
  tabId: number,
  sendResponse: (response: { success: boolean; consoleLogs: ConsoleLog[]; networkLogs: NetworkLog[] }) => void
) {
  const logs = tabLogs.get(tabId) || { consoleLogs: [], networkLogs: [] };
  const cleanNetworkLogs = logs.networkLogs.map(({ _requestId, _startTime, ...rest }) => rest);
  sendResponse({ success: true, consoleLogs: logs.consoleLogs, networkLogs: cleanNetworkLogs as NetworkLog[] });
}

chrome.debugger.onEvent.addListener((source, method, params: any) => {
  if (!source.tabId) return;
  const logs = tabLogs.get(source.tabId);
  if (!logs) return;

  if (method === 'Runtime.consoleAPICalled') {
    let msg = '';
    if (params.args && params.args.length > 0) {
      msg = params.args.map((a: any) => a.value !== undefined ? String(a.value) : a.description || '').join(' ');
    }
    logs.consoleLogs.push({
      level: params.type === 'error' ? 'error' : params.type === 'warning' ? 'warn' : 'log',
      message: msg.slice(0, 500),
      timestamp: new Date().toISOString(),
    });
    if (logs.consoleLogs.length > 20) logs.consoleLogs.shift();
  } else if (method === 'Runtime.exceptionThrown') {
    const msg = params.exceptionDetails?.exception?.description || params.exceptionDetails?.text || 'Unknown Error';
    logs.consoleLogs.push({
      level: 'error',
      message: String(msg).slice(0, 500),
      timestamp: new Date().toISOString(),
    });
    if (logs.consoleLogs.length > 20) logs.consoleLogs.shift();
  } else if (method === 'Network.requestWillBeSent') {
    logs.networkLogs.push({
      method: params.request.method,
      url: params.request.url.slice(0, 200),
      status: 0,
      duration: 0,
      timestamp: new Date().toISOString(),
      _requestId: params.requestId,
      _startTime: Date.now(),
    });
    if (logs.networkLogs.length > 20) logs.networkLogs.shift();
  } else if (method === 'Network.responseReceived') {
    const req = logs.networkLogs.find(r => r._requestId === params.requestId);
    if (req) {
      req.status = params.response.status;
      if (req._startTime) {
        req.duration = Date.now() - req._startTime;
      }
    }
  }
});

chrome.debugger.onDetach.addListener((source) => {
  if (source.tabId) {
    tabLogs.delete(source.tabId);
  }
});
