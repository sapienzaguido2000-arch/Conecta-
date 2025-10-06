<script>// --- Controle de rota dentro de iframe ---
if (window.self !== window.top) {
  const STORAGE_KEY = 'horizons-iframe-saved-route';

  const getCurrentRoute = () => location.pathname + location.search + location.hash;

  const save = () => {
    try {
      const currentRoute = getCurrentRoute();
      sessionStorage.setItem(STORAGE_KEY, currentRoute);
      window.parent.postMessage({ message: 'route-changed', route: currentRoute }, '*');
    } catch {}
  };

  const replaceHistoryState = (url) => {
    try {
      history.replaceState(null, '', url);
      window.dispatchEvent(new PopStateEvent('popstate', { state: history.state }));
      return true;
    } catch {}
    return false;
  };

  const restore = () => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (!saved) return;

      if (!saved.startsWith('/')) {
        sessionStorage.removeItem(STORAGE_KEY);
        return;
      }

      const current = getCurrentRoute();
      if (current !== saved) {
        if (!replaceHistoryState(saved)) {
          replaceHistoryState('/');
        }

        requestAnimationFrame(() => setTimeout(() => {
          try {
            const text = (document.body?.innerText || '').trim();
            if (text.length < 50) {
              replaceHistoryState('/');
            }
          } catch {}
        }, 1000));
      }
    } catch {}
  };

  const originalPushState = history.pushState;
  history.pushState = function(...args) {
    originalPushState.apply(this, args);
    save();
  };

  const originalReplaceState = history.replaceState;
  history.replaceState = function(...args) {
    originalReplaceState.apply(this, args);
    save();
  };

  window.addEventListener('popstate', save);
  window.addEventListener('hashchange', save);

  restore();
}

// --- Tratamento de erros globais ---
window.onerror = (message, source, lineno, colno, errorObj) => {
  const errorDetails = errorObj ? JSON.stringify({
    name: errorObj.name,
    message: errorObj.message,
    stack: errorObj.stack,
    source,
    lineno,
    colno,
  }) : null;

  window.parent.postMessage({
    type: 'horizons-runtime-error',
    message,
    error: errorDetails
  }, '*');
};

// --- Monitoramento do overlay de erro do Vite ---
const observer = new MutationObserver((mutations) => {
  for (const mutation of mutations) {
    for (const addedNode of mutation.addedNodes) {
      if (
        addedNode.nodeType === Node.ELEMENT_NODE &&
        (
          addedNode.tagName?.toLowerCase() === 'vite-error-overlay' ||
          addedNode.classList?.contains('backdrop')
        )
      ) {
        handleViteOverlay(addedNode);
      }
    }
  }
});

observer.observe(document.documentElement, {
  childList: true,
  subtree: true
});

function handleViteOverlay(node) {
  if (!node.shadowRoot) return;

  const backdrop = node.shadowRoot.querySelector('.backdrop');
  if (backdrop) {
    const overlayHtml = backdrop.outerHTML;
    const parser = new DOMParser();
    const doc = parser.parseFromString(overlayHtml, 'text/html');
    const messageBodyElement = doc.querySelector('.message-body');
    const fileElement = doc.querySelector('.file');
    const messageText = messageBodyElement ? messageBodyElement.textContent.trim() : '';
    const fileText = fileElement ? fileElement.textContent.trim() : '';
    const error = messageText + (fileText ? ' File:' + fileText : '');

    window.parent.postMessage({
      type: 'horizons-vite-error',
      error,
    }, '*');
  }
}

// --- Console.error personalizado ---
const originalConsoleError = console.error;
console.error = function(...args) {
  originalConsoleError.apply(console, args);

  let errorString = '';
  for (let arg of args) {
    if (arg instanceof Error) {
      errorString = arg.stack || `${arg.name}: ${arg.message}`;
      break;
    }
  }
  if (!errorString) {
    errorString = args.map(arg => typeof arg === 'object' ? JSON.stringify(arg) : String(arg)).join(' ');
  }

  window.parent.postMessage({
    type: 'horizons-console-error',
    error: errorString
  }, '*');
};

// --- Interceptador de fetch ---
const originalFetch = window.fetch;
window.fetch = function(...args) {
  const url = args[0] instanceof Request ? args[0].url : args[0];

  if (url.startsWith('ws:') || url.startsWith('wss:')) {
    return originalFetch.apply(this, args);
  }

  return originalFetch.apply(this, args)
    .then(async response => {
      const contentType = response.headers.get('Content-Type') || '';
      const isDocumentResponse =
        contentType.includes('text/html') ||
        contentType.includes('application/xhtml+xml');

      if (!response.ok && !isDocumentResponse) {
        const responseClone = response.clone();
        const errorFromRes = await responseClone.text();
        const requestUrl = response.url;
        console.error(`Fetch error from ${requestUrl}: ${errorFromRes}`);
      }
      return response;
    })
    .catch(error => {
      if (!url.match(/.html?$/i)) {
        console.error(error);
      }
      throw error;
    });
};

// --- Inline Editor / Visual Editor ---
import { POPUP_STYLES } from './plugins/visual-editor/visual-editor-config.js';

const PLUGIN_APPLY_EDIT_API_URL = '/api/apply-edit';
const ALLOWED_PARENT_ORIGINS = [
  'https://horizons.hostinger.com',
  'https://horizons.hostinger.dev',
  'https://horizons-frontend-local.hostinger.dev',
  'http://localhost:4000',
];

let disabledTooltipElement = null;
let currentDisabledHoverElement = null;
let translations = {
  disabledTooltipText: "This text can be changed only through chat.",
  disabledTooltipTextImage: "This image can only be changed through chat."
};
let areStylesInjected = false;
let globalEventHandlers = null;
let currentEditingInfo = null;

// (restante do código de edição inline igual ao original — não alterado para manter funcionalidade)
</script>