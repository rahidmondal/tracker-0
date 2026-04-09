import { useStorage } from '@plasmohq/storage/hook';
import { useCallback, useEffect, useRef, useState } from 'react';
import './sidepanel.css';

import type { BugContext, BugLocation } from '@tracker-0/shared';

interface CaptureState {
  screenshotDataUrl: string | null;
  videoBlob: Blob | null;
  videoUrl: string | null;
  location: BugLocation | null;
  context: BugContext | null;
  reproductionSteps: string[];
}

type View = 'settings' | 'dashboard' | 'review';

function SidePanel() {
  const [apiKey, setApiKey] = useStorage('tracker_api_key', '');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [projects] = useStorage<any[]>('projects', []);

  const [view, setView] = useState<View>('dashboard');
  const [isRecording, setIsRecording] = useState(false);
  const [isStepRecording, setIsStepRecording] = useState(false);
  const [isConsoleCapturing, setIsConsoleCapturing] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');

  const [capture, setCapture] = useState<CaptureState>({
    screenshotDataUrl: null,
    videoBlob: null,
    videoUrl: null,
    location: null,
    context: null,
    reproductionSteps: [],
  });

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    if (!apiKey) {
      setView('settings');
    } else if (view === 'settings') {
      setView('dashboard');
    }

    if (apiKey) {
      chrome.runtime.sendMessage({ action: 'FETCH_PROJECTS' });
    }
  }, [apiKey]);

  useEffect(() => {
    return () => {
      if (capture.videoUrl) {
        URL.revokeObjectURL(capture.videoUrl);
      }
    };
  }, [capture.videoUrl]);

  const clearError = useCallback(() => setError(null), []);

  useEffect(() => {
    if (!successMessage) return;
    const timer = setTimeout(() => setSuccessMessage(null), 3000);
    return () => clearTimeout(timer);
  }, [successMessage]);

  const captureCount = (capture.screenshotDataUrl ? 1 : 0) + (capture.videoBlob ? 1 : 0);

  const sendToBackground = useCallback((message: { action: string; [key: string]: unknown }): Promise<any> => {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage(message, response => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        resolve(response);
      });
    });
  }, []);

  const sendToContent = useCallback(
    async (message: { action: string; [key: string]: unknown }): Promise<any> => {
      const bgResponse = await sendToBackground({ action: 'GET_ACTIVE_TAB' });
      if (!bgResponse?.success || !bgResponse.tabId) {
        throw new Error('No active tab found. Please click on a webpage first.');
      }

      return new Promise((resolve, reject) => {
        chrome.tabs.sendMessage(bgResponse.tabId, message, response => {
          if (chrome.runtime.lastError) {
            reject(new Error('Content script not ready. Please refresh the page and try again.'));
            return;
          }
          resolve(response);
        });
      });
    },
    [sendToBackground],
  );

  const startRecording = useCallback(async () => {
    clearError();
    try {
      // 1. Request capture directly from the side panel DOM.
      // 'displaySurface: "browser"' tells the picker to default to selecting a tab.
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          displaySurface: 'browser',
        } as any,
        audio: true,
      });

      chunksRef.current = [];
      const recorder = new MediaRecorder(stream, {
        mimeType: 'video/webm;codecs=vp9',
      });

      recorder.ondataavailable = (e: BlobEvent) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        setCapture(prev => {
          if (prev.videoUrl) URL.revokeObjectURL(prev.videoUrl);
          return { ...prev, videoBlob: blob, videoUrl: url };
        });
        stream.getTracks().forEach(track => track.stop());
        setIsRecording(false);
        if (recordingTimerRef.current) {
          clearInterval(recordingTimerRef.current);
          recordingTimerRef.current = null;
        }
      };

      recorder.onerror = () => {
        setError('Recording failed unexpectedly');
        setIsRecording(false);
        stream.getTracks().forEach(track => track.stop());
        if (recordingTimerRef.current) {
          clearInterval(recordingTimerRef.current);
          recordingTimerRef.current = null;
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(1000);

      setIsRecording(true);
      setRecordingSeconds(0);
      recordingTimerRef.current = setInterval(() => {
        setRecordingSeconds(prev => prev + 1);
      }, 1000);

      // Handle the user clicking "Stop sharing" natively in the Chrome banner
      stream.getVideoTracks()[0].onended = () => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      };
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start recording. Permission may have been denied.');
    }
  }, [clearError]);
  const stopRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    }
    mediaRecorderRef.current = null;
  }, []);

  const toggleStepRecording = useCallback(async () => {
    clearError();
    const newState = !isStepRecording;
    try {
      await sendToContent({
        action: 'TOGGLE_STEP_RECORDING',
        enabled: newState,
      });
      setIsStepRecording(newState);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to toggle step recording');
    }
  }, [isStepRecording, sendToContent, clearError]);

  const toggleConsoleCapture = useCallback(async () => {
    clearError();
    const newState = !isConsoleCapturing;
    try {
      const activeTabRes = await sendToBackground({ action: 'GET_ACTIVE_TAB' });
      if (!activeTabRes?.success || !activeTabRes.tabId) {
        throw new Error('No active tab found');
      }
      
      const response = await sendToBackground({
        action: newState ? 'START_DEBUGGER' : 'STOP_DEBUGGER',
        tabId: activeTabRes.tabId,
      });
      
      if (!response?.success) {
        const errStr = response?.error || '';
        if (newState && (errStr.includes('Cannot attach to this target') || errStr.includes('debugger'))) {
          throw new Error('Close Chrome DevTools to enable capture.');
        }
        throw new Error(errStr || `Failed to ${newState ? 'start' : 'stop'} debugger`);
      }
      setIsConsoleCapturing(newState);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to toggle console capture');
    }
  }, [isConsoleCapturing, sendToBackground, clearError]);

  const handleScreenshot = useCallback(async () => {
    clearError();
    try {
      const response = await sendToBackground({ action: 'CAPTURE_SCREENSHOT' });
      if (!response?.success || !response.dataUrl) {
        throw new Error(response?.error || 'Failed to capture screenshot');
      }
      setCapture(prev => ({ ...prev, screenshotDataUrl: response.dataUrl }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to capture screenshot');
    }
  }, [sendToBackground, clearError]);

  const openReview = useCallback(async () => {
    clearError();
    try {
      const activeTabRes = await sendToBackground({ action: 'GET_ACTIVE_TAB' });
      const tabId = activeTabRes?.tabId;

      if (!isConsoleCapturing && tabId) {
        try {
          await sendToBackground({ action: 'START_DEBUGGER', tabId });
          setIsConsoleCapturing(true);
        } catch { }
      }

      const pageData = await sendToContent({ action: 'GET_PAGE_DATA' });
      
      let debugLogs = { consoleLogs: [], networkLogs: [] };
      if (tabId) {
        try {
           const logRes = await sendToBackground({ action: 'GET_DEBUGGER_LOGS', tabId });
           if (logRes?.success) debugLogs = logRes as any;
        } catch {}
      }

      setCapture(prev => ({
        ...prev,
        location: pageData.location,
        context: {
          ...pageData.context,
          consoleLogs: debugLogs.consoleLogs || [],
          networkLogs: debugLogs.networkLogs || [],
        },
        reproductionSteps: pageData.reproductionSteps || [],
      }));
      setView('review');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to collect page data');
    }
  }, [sendToContent, sendToBackground, clearError, isConsoleCapturing]);

  const removeStep = useCallback((index: number) => {
    setCapture(prev => ({
      ...prev,
      reproductionSteps: prev.reproductionSteps.filter((_, i) => i !== index),
    }));
  }, []);

  const removeScreenshot = useCallback(() => {
    setCapture(prev => ({ ...prev, screenshotDataUrl: null }));
  }, []);

  const removeVideo = useCallback(() => {
    setCapture(prev => {
      if (prev.videoUrl) URL.revokeObjectURL(prev.videoUrl);
      return { ...prev, videoBlob: null, videoUrl: null };
    });
  }, []);

  const handleSubmit = useCallback(async () => {
    clearError();
    if (!title.trim()) {
      setError('Title is required');
      return;
    }

    setIsSubmitting(true);

    try {
      const bugPayload = {
        title: title.trim(),
        description: description.trim(),
        projectId: selectedProjectId || undefined,
        location: capture.location || {
          origin: '',
          pathname: '',
          search: '',
          href: '',
        },
        context: capture.context || {
          consoleLogs: [],
          networkLogs: [],
          userAgent: navigator.userAgent,
          screenSize: { width: screen.width, height: screen.height },
        },
        reproductionSteps: capture.reproductionSteps,
        attachments: {},
        status: 'open' as const,
        createdAt: new Date().toISOString(),
      };

      const formData = new FormData();
      formData.append('bug', JSON.stringify(bugPayload));

      if (capture.screenshotDataUrl) {
        const screenshotBlob = await dataUrlToBlob(capture.screenshotDataUrl);
        formData.append('screenshot', screenshotBlob, 'screenshot.png');
      }

      if (capture.videoBlob) {
        formData.append('recording', capture.videoBlob, 'recording.webm');
      }

      const apiUrl = process.env.PLASMO_PUBLIC_API_URL || 'http://localhost:3001';

      const response = await fetch(`${apiUrl}/api/bugs`, {
        method: 'POST',
        headers: {
          'X-API-Key': apiKey,
        },
        body: formData,
      });

      if (!response.ok) {
        const text = await response.text();
        if (response.status === 403) {
          throw new Error('API key lacks permission to submit bugs. Make sure the key has the bugs:write scope.');
        } else if (response.status === 401) {
          throw new Error('Invalid or expired API key. Please update it in Settings.');
        }
        throw new Error(`Submit failed (${response.status}): ${text}`);
      }

      const responseData = await response.json();

      setTitle('');
      setDescription('');
      setCapture({
        screenshotDataUrl: null,
        videoBlob: null,
        videoUrl: null,
        location: null,
        context: null,
        reproductionSteps: [],
      });
      setView('dashboard');
      setSuccessMessage(`Logged to ${responseData.projectName || 'General'}`);

      try {
        await sendToContent({ action: 'CLEAR_DATA' });
      } catch {
        // Content script may not be available — non-critical
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setIsSubmitting(false);
    }
  }, [title, description, capture, apiKey, clearError, sendToContent]);

  const formatTime = (seconds: number): string => {
    const m = Math.floor(seconds / 60)
      .toString()
      .padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const handleSaveApiKey = () => {
    if (apiKeyInput.trim()) {
      setApiKey(apiKeyInput.trim());
    }
  };

  // ──── Settings View ────

  if (view === 'settings') {
    return (
      <div className="sidebar">
        <div className="sidebar-header">
          <h1>Tracker-0</h1>
          {apiKey && (
            <button className="icon-btn" onClick={() => setView('dashboard')}>
              ←
            </button>
          )}
        </div>

        <div className="settings-view">
          <p className="info-text">Enter your API key from the Tracker-0 dashboard to authenticate bug reports.</p>

          <div className="form-group">
            <label className="form-label">API Key</label>
            <input
              className="form-input"
              type="password"
              placeholder="tk0_..."
              value={apiKeyInput}
              onChange={e => setApiKeyInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSaveApiKey()}
            />
          </div>

          <button className="btn btn-primary btn-block" onClick={handleSaveApiKey}>
            Save API Key
          </button>

          {apiKey && (
            <div className="form-group" style={{ marginTop: 8 }}>
              <label className="form-label">Current Key</label>
              <div className="metadata-block">
                <dd>{apiKey.slice(0, 8)}••••••••</dd>
              </div>
              <button
                className="btn btn-outline btn-block"
                onClick={() => {
                  setApiKey('');
                  setApiKeyInput('');
                }}
                style={{ marginTop: 4 }}
              >
                Remove Key
              </button>
            </div>
          )}
        </div>

        <div className="sidebar-footer">v0.1.0</div>
      </div>
    );
  }

  if (view === 'review') {
    return (
      <div className="sidebar">
        <div className="sidebar-header">
          <h1>Review Report</h1>
          <button className="icon-btn" onClick={() => setView('dashboard')}>
            ←
          </button>
        </div>

        {error && <div className="error-banner">{error}</div>}

        <div className="review-form">
          {projects && projects.length > 0 && (
            <div className="form-group">
              <label className="form-label">Project</label>
              <select
                className="form-input"
                style={{ appearance: 'auto', padding: '0.5rem' }}
                value={selectedProjectId}
                onChange={e => setSelectedProjectId(e.target.value)}
              >
                <option value="">Auto-detect (Domain Match)</option>
                {projects.map(p => (
                  <option key={p._id || p.id} value={p._id || p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Title</label>
            <input
              className="form-input"
              placeholder="Bug title..."
              value={title}
              onChange={e => setTitle(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea
              className="form-textarea"
              placeholder="Describe the issue..."
              value={description}
              onChange={e => setDescription(e.target.value)}
            />
          </div>

          {/* Attachments */}
          {(capture.screenshotDataUrl || capture.videoUrl) && (
            <div className="preview-section">
              <span className="section-heading">Attachments</span>

              {capture.screenshotDataUrl && (
                <div className="preview-card">
                  <img src={capture.screenshotDataUrl} alt="Screenshot" />
                  <button className="remove-btn" onClick={removeScreenshot}>
                    ✕
                  </button>
                  <div className="preview-label">Screenshot</div>
                </div>
              )}

              {capture.videoUrl && (
                <div className="preview-card">
                  <video src={capture.videoUrl} controls />
                  <button className="remove-btn" onClick={removeVideo}>
                    ✕
                  </button>
                  <div className="preview-label">Recording</div>
                </div>
              )}
            </div>
          )}

          {/* URL Metadata */}
          {capture.location && (
            <div>
              <span className="section-heading">Page Info</span>
              <dl className="metadata-block">
                <dt>URL</dt>
                <dd>{capture.location.href}</dd>
                <dt>Origin</dt>
                <dd>{capture.location.origin}</dd>
                <dt>Path</dt>
                <dd>{capture.location.pathname}</dd>
              </dl>
            </div>
          )}

          {/* Context */}
          {capture.context && (
            <div>
              <span className="section-heading">Environment</span>
              <dl className="metadata-block">
                <dt>Screen</dt>
                <dd>
                  {capture.context.screenSize.width} × {capture.context.screenSize.height}
                </dd>
                <dt>User Agent</dt>
                <dd style={{ fontSize: '0.72rem' }}>{capture.context.userAgent}</dd>
              </dl>
            </div>
          )}

          {/* Developer Logs */}
          {capture.context && (capture.context.consoleLogs.length > 0 || (capture.context.networkLogs && capture.context.networkLogs.length > 0)) && (
            <div>
              <span className="section-heading">
                Developer Logs (Console: {capture.context.consoleLogs.length} | Network: {capture.context.networkLogs?.length || 0})
              </span>
              {capture.context.consoleLogs.length > 0 && (
                <div className="console-list mt-2">
                  {capture.context.consoleLogs.map((entry, i) => (
                    <div key={i} className={`console-entry ${entry.level}`}>
                      [{entry.level}] {entry.message}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Reproduction Steps */}
          {capture.reproductionSteps.length > 0 && (
            <div>
              <span className="section-heading">Steps ({capture.reproductionSteps.length})</span>
              <ul className="steps-list">
                {capture.reproductionSteps.map((step, i) => (
                  <li key={i} className="step-item">
                    <span className="step-number">{i + 1}.</span>
                    <span className="step-text">{step}</span>
                    <button className="step-remove" onClick={() => removeStep(i)}>
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {isSubmitting ? (
            <div className="submitting-overlay">
              <div className="spinner" />
              Submitting...
            </div>
          ) : (
            <div className="submit-area">
              <button className="btn btn-outline" onClick={() => setView('dashboard')}>
                Back
              </button>
              <button className="btn btn-primary" onClick={handleSubmit}>
                Submit Report
              </button>
            </div>
          )}
        </div>

        <div className="sidebar-footer">v0.1.0</div>
      </div>
    );
  }

  return (
    <div className="sidebar">
      <div className="sidebar-header">
        <h1>Tracker-0</h1>
        <div className="header-actions">
          <button className="icon-btn" onClick={() => setView('settings')}>
            ⚙️
          </button>
        </div>
      </div>

      {error && <div className="error-banner">{error}</div>}
      {successMessage && <div className="success-toast">✓ {successMessage}</div>}

      <div className="dashboard">
        {/* REC Badge */}
        {isRecording && (
          <div className="rec-badge">
            <div className="rec-dot" />
            <span>REC</span>
            <span className="rec-timer">{formatTime(recordingSeconds)}</span>
          </div>
        )}

        {/* Capture Tools */}
        <div className="capture-tools">
          <span className="section-heading">Capture Tools</span>

          <div className="tool-row">
            <button className="btn btn-primary" disabled={isRecording} onClick={handleScreenshot}>
              📸 Screenshot
            </button>

            {isRecording ? (
              <button className="btn btn-danger" onClick={stopRecording}>
                ⏹ Stop Recording
              </button>
            ) : (
              <button className="btn btn-primary" onClick={startRecording}>
                🎥 Record Tab
              </button>
            )}
          </div>

          <div className="toggle-row">
            <span className="toggle-label">🧾 Auto-Steps</span>
            <button className={`toggle-switch ${isStepRecording ? 'active' : ''}`} onClick={toggleStepRecording} />
          </div>

          <div className="toggle-row">
            <span className="toggle-label">📋 Console Logs</span>
            <button className={`toggle-switch ${isConsoleCapturing ? 'active' : ''}`} onClick={toggleConsoleCapture} />
          </div>
        </div>

        {/* Status */}
        <div className="status-row">
          {capture.screenshotDataUrl && <span className="status-badge">📸 Screenshot ready</span>}
          {capture.videoBlob && <span className="status-badge">🎥 Video ready</span>}
          {isStepRecording && <span className="status-badge">🧾 Recording steps</span>}
          {isConsoleCapturing && <span className="status-badge">📋 Capturing console</span>}
        </div>

        {/* Previews */}
        {(capture.screenshotDataUrl || capture.videoUrl) && (
          <div className="preview-section">
            <span className="section-heading">Previews</span>

            {capture.screenshotDataUrl && (
              <div className="preview-card">
                <img src={capture.screenshotDataUrl} alt="Screenshot preview" />
                <button className="remove-btn" onClick={removeScreenshot}>
                  ✕
                </button>
                <div className="preview-label">Screenshot</div>
              </div>
            )}

            {capture.videoUrl && (
              <div className="preview-card">
                <video src={capture.videoUrl} controls />
                <button className="remove-btn" onClick={removeVideo}>
                  ✕
                </button>
                <div className="preview-label">Recording</div>
              </div>
            )}
          </div>
        )}

        {/* Review Button */}
        <button className="btn btn-primary btn-block" onClick={openReview}>
          📝 Review & Submit
          {captureCount > 0 && <span className="capture-count">{captureCount}</span>}
        </button>

        {/* Empty State */}
        {!capture.screenshotDataUrl && !capture.videoUrl && !isRecording && (
          <div className="empty-state">
            <span className="empty-state-icon">🐞</span>
            <span className="empty-state-text">Capture a screenshot or record the tab to start a bug report.</span>
          </div>
        )}
      </div>

      <div className="sidebar-footer">v0.1.0</div>
    </div>
  );
}

async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const response = await fetch(dataUrl);
  return response.blob();
}

export default SidePanel;
