export {};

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
