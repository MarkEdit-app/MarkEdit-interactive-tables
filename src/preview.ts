import { ViewPlugin } from '@codemirror/view';
import type { EditorView } from '@codemirror/view';

export const viewModes = ['edit', 'side-by-side', 'preview', 'syntax-hidden'] as const;
export type ViewMode = typeof viewModes[number];

export function currentViewMode(view: EditorView): ViewMode {
  const body = view.dom.ownerDocument.body;
  if (body.querySelector(':scope > .markdown-body.overlay') !== null) {
    return 'preview';
  }

  if (body.classList.contains('markdown-container')) {
    return 'side-by-side';
  }

  return view.dom.classList.contains('cm-md-syntaxHiddenMode') ? 'syntax-hidden' : 'edit';
}

export function observeViewMode(listener: (view: EditorView) => void) {
  return ViewPlugin.define(view => {
    const { body, defaultView } = view.dom.ownerDocument;
    const attributes = { attributes: true, attributeFilter: ['class'] };
    let destroyed = false;

    const observe = () => {
      observer.disconnect();
      observer.observe(body, { ...attributes, childList: true });
      observer.observe(view.dom, attributes);

      const pane = body.querySelector(':scope > .markdown-body');
      if (pane !== null) {
        observer.observe(pane, attributes);
      }
    };

    const sync = () => {
      if (destroyed) {
        return;
      }

      observe();
      if (!view.composing) {
        listener(view);
      }
    };

    const observer = new defaultView!.MutationObserver(sync);
    const scheduleSync = () => queueMicrotask(sync);
    observe();

    view.dom.addEventListener('compositionend', scheduleSync);
    scheduleSync(); // Reconfiguration cannot run during the ViewPlugin constructor

    return {
      destroy() {
        destroyed = true;
        observer.disconnect();
        view.dom.removeEventListener('compositionend', scheduleSync);
      },
    };
  });
}
