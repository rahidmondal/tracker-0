import type { PlasmoCSConfig } from 'plasmo';

export const config: PlasmoCSConfig = {
  matches: ['<all_urls>'],
  all_frames: false,
};

interface ConsoleEntry {
  level: string;
  message: string;
  timestamp: string;
}

const MAX_STEPS = 15;
const MAX_CONSOLE_ENTRIES = 20;
const DUPLICATE_THRESHOLD_MS = 300;

let recordedSteps: string[] = [];
let consoleLogs: ConsoleEntry[] = [];
let isStepRecording = false;
let isConsoleCapturing = false;
let lastStepTime = 0;
let lastStepText = '';

const CHANNEL_KEY = crypto.randomUUID();
const VALID_LEVELS = new Set(['log', 'warn', 'error']);

function injectPageConsoleCapture() {
  try {
    const scriptCode = `
      (function() {
        const CHANNEL_KEY = '${CHANNEL_KEY}';
        const injectedFlag = Symbol.for('__tracker0_' + CHANNEL_KEY);
        if (window[injectedFlag]) return;
        window[injectedFlag] = true;

        const originalConsole = {
          log: console.log.bind(console),
          warn: console.warn.bind(console),
          error: console.error.bind(console),
        };

        function wrap(level, original) {
          return function(...args) {
            original(...args);
            try {
              const message = args.map(function(arg) {
                if (typeof arg === 'string') return arg;
                try { return JSON.stringify(arg); }
                catch(e) { return String(arg); }
              }).join(' ');

              window.postMessage({
                source: 'tracker-0-console-capture',
                key: CHANNEL_KEY,
                level: level,
                message: message.slice(0, 500),
                timestamp: new Date().toISOString(),
              }, window.location.origin);
            } catch(e) { /* swallow serialization errors */ }
          };
        }

        window.addEventListener('message', function(e) {
          if (e.origin !== window.location.origin) return;
          if (e.data && e.data.source === 'tracker-0-console-control' && e.data.key === CHANNEL_KEY) {
            if (e.data.action === 'start') {
              console.log = wrap('log', originalConsole.log);
              console.warn = wrap('warn', originalConsole.warn);
              console.error = wrap('error', originalConsole.error);
            } else if (e.data.action === 'stop') {
              console.log = originalConsole.log;
              console.warn = originalConsole.warn;
              console.error = originalConsole.error;
            }
          }
        });
      })();
    `;

    // Try different injection methods
    injectViaDataUrl(scriptCode) || injectViaFunction(scriptCode) || fallbackInlineScript(scriptCode);
  } catch (error) {
    console.warn('[tracker-0] Failed to inject console capture:', error);
  }
}

function injectViaDataUrl(scriptCode: string): boolean {
  try {
    const script = document.createElement('script');
    const blob = new Blob([scriptCode], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    script.src = url;
    script.onload = () => URL.revokeObjectURL(url);
    script.onerror = () => URL.revokeObjectURL(url);
    (document.head || document.documentElement).appendChild(script);
    script.remove();
    return true;
  } catch {
    return false;
  }
}

function injectViaFunction(scriptCode: string): boolean {
  try {
    const script = document.createElement('script');
    script.textContent = `(${function () {
      const code = arguments[0];
      const func = new Function(code);
      func();
    }.toString()})(${JSON.stringify(scriptCode)});`;
    (document.head || document.documentElement).appendChild(script);
    script.remove();
    return true;
  } catch {
    return false;
  }
}

function fallbackInlineScript(scriptCode: string): boolean {
  try {
    const script = document.createElement('script');
    script.textContent = scriptCode;
    (document.head || document.documentElement).appendChild(script);
    script.remove();
    return true;
  } catch {
    return false;
  }
}

window.addEventListener('message', event => {
  if (event.origin !== window.location.origin) return;
  if (
    event.data?.source === 'tracker-0-console-capture' &&
    event.data.key === CHANNEL_KEY &&
    typeof event.data.message === 'string' &&
    typeof event.data.timestamp === 'string' &&
    VALID_LEVELS.has(event.data.level)
  ) {
    consoleLogs.push({
      level: event.data.level,
      message: event.data.message.slice(0, 500),
      timestamp: event.data.timestamp,
    });
    if (consoleLogs.length > MAX_CONSOLE_ENTRIES) {
      consoleLogs.shift();
    }
  }
});

injectPageConsoleCapture();

function startConsoleCapture() {
  if (isConsoleCapturing) return;
  isConsoleCapturing = true;
  window.postMessage(
    { source: 'tracker-0-console-control', key: CHANNEL_KEY, action: 'start' },
    window.location.origin,
  );
}

function stopConsoleCapture() {
  if (!isConsoleCapturing) return;
  isConsoleCapturing = false;
  window.postMessage({ source: 'tracker-0-console-control', key: CHANNEL_KEY, action: 'stop' }, window.location.origin);
}

function getElementDescriptor(el: HTMLElement): string {
  const tag = el.tagName.toLowerCase();

  const text = el.innerText?.trim().slice(0, 30);
  const ariaLabel = el.getAttribute('aria-label');
  const placeholder = el.getAttribute('placeholder');
  const name = el.getAttribute('name');
  const id = el.id;
  const type = el.getAttribute('type');

  const label = ariaLabel || placeholder || text || name || id || type || tag;
  return `"${label}"`;
}

function isVisible(el: HTMLElement): boolean {
  if (!el.offsetParent && el.tagName !== 'BODY') return false;
  const style = window.getComputedStyle(el);
  return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0';
}

function isExtensionElement(el: HTMLElement): boolean {
  let current: HTMLElement | null = el;
  while (current) {
    if (current.id?.startsWith('plasmo') || current.tagName === 'PLASMO-CSUI') {
      return true;
    }
    current = current.parentElement;
  }
  return false;
}

function isDuplicate(stepText: string): boolean {
  const now = Date.now();
  if (stepText === lastStepText && now - lastStepTime < DUPLICATE_THRESHOLD_MS) {
    return true;
  }
  lastStepTime = now;
  lastStepText = stepText;
  return false;
}

function pushStep(step: string) {
  if (isDuplicate(step)) return;
  recordedSteps.push(step);
  if (recordedSteps.length > MAX_STEPS) {
    recordedSteps.shift();
  }
}

function handleClick(e: Event) {
  if (!isStepRecording) return;
  const target = e.target as HTMLElement;
  if (!target || !isVisible(target) || isExtensionElement(target)) return;

  const tag = target.tagName.toLowerCase();
  const descriptor = getElementDescriptor(target);

  if (tag === 'button' || target.getAttribute('role') === 'button') {
    pushStep(`Clicked button ${descriptor}`);
  } else if (tag === 'a') {
    pushStep(`Clicked link ${descriptor}`);
  } else if (tag === 'input' && target.getAttribute('type') === 'checkbox') {
    const checked = (target as HTMLInputElement).checked;
    pushStep(`${checked ? 'Checked' : 'Unchecked'} checkbox ${descriptor}`);
  } else if (tag === 'input' && target.getAttribute('type') === 'radio') {
    pushStep(`Selected radio ${descriptor}`);
  } else {
    pushStep(`Clicked ${tag} ${descriptor}`);
  }
}

function handleChange(e: Event) {
  if (!isStepRecording) return;
  const target = e.target as HTMLElement;
  if (!target || !isVisible(target) || isExtensionElement(target)) return;

  const tag = target.tagName.toLowerCase();
  const descriptor = getElementDescriptor(target);

  if (tag === 'select') {
    const value = (target as HTMLSelectElement).selectedOptions[0]?.text || '';
    pushStep(`Selected option "${value.slice(0, 30)}" in ${descriptor}`);
  }
}

let inputDebounceTimers = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();

function handleInput(e: Event) {
  if (!isStepRecording) return;
  const target = e.target as HTMLElement;
  if (!target || !isVisible(target) || isExtensionElement(target)) return;

  const tag = target.tagName.toLowerCase();
  if (tag !== 'input' && tag !== 'textarea') return;

  const existing = inputDebounceTimers.get(target);
  if (existing) clearTimeout(existing);

  const timer = setTimeout(() => {
    const descriptor = getElementDescriptor(target);
    pushStep(`Typed in ${tag} ${descriptor}`);
    inputDebounceTimers.delete(target);
  }, 500);

  inputDebounceTimers.set(target, timer);
}

document.addEventListener('click', handleClick, true);
document.addEventListener('change', handleChange, true);
document.addEventListener('input', handleInput, true);

function getPageMetadata() {
  return {
    location: {
      origin: window.location.origin,
      pathname: window.location.pathname,
      search: window.location.search,
      href: window.location.href,
    },
    context: {
      consoleLogs: [...consoleLogs],
      userAgent: navigator.userAgent,
      screenSize: {
        width: window.screen.width,
        height: window.screen.height,
      },
    },
    reproductionSteps: [...recordedSteps],
  };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  switch (message.action) {
    case 'TOGGLE_STEP_RECORDING':
      isStepRecording = message.enabled;
      sendResponse({ success: true, isStepRecording });
      break;

    case 'TOGGLE_CONSOLE_CAPTURE':
      if (message.enabled) {
        startConsoleCapture();
      } else {
        stopConsoleCapture();
      }
      sendResponse({ success: true, isConsoleCapturing });
      break;

    case 'GET_PAGE_DATA':
      sendResponse(getPageMetadata());
      break;

    case 'CLEAR_DATA':
      recordedSteps = [];
      consoleLogs = [];
      sendResponse({ success: true });
      break;

    default:
      return false;
  }
  return true;
});
