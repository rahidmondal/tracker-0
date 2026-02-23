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

const originalConsole = {
  log: console.log.bind(console),
  warn: console.warn.bind(console),
  error: console.error.bind(console),
};

function startConsoleCapture() {
  if (isConsoleCapturing) return;
  isConsoleCapturing = true;

  const wrap = (level: string, original: (...args: unknown[]) => void) => {
    return (...args: unknown[]) => {
      original(...args);

      const message = args
        .map(arg => {
          if (typeof arg === 'string') return arg;
          try {
            return JSON.stringify(arg);
          } catch {
            return String(arg);
          }
        })
        .join(' ');

      consoleLogs.push({
        level,
        message: message.slice(0, 500),
        timestamp: new Date().toISOString(),
      });

      if (consoleLogs.length > MAX_CONSOLE_ENTRIES) {
        consoleLogs.shift();
      }
    };
  };

  console.log = wrap('log', originalConsole.log);
  console.warn = wrap('warn', originalConsole.warn);
  console.error = wrap('error', originalConsole.error);
}

function stopConsoleCapture() {
  if (!isConsoleCapturing) return;
  isConsoleCapturing = false;

  console.log = originalConsole.log;
  console.warn = originalConsole.warn;
  console.error = originalConsole.error;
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
