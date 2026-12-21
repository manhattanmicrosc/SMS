import React, { useEffect, useRef, useState } from 'react';

const ALLOWED_TAGS = new Set([
  'P', 'DIV', 'BR', 'STRONG', 'B', 'EM', 'I', 'U',
  'SUP', 'SUB', 'SPAN', 'UL', 'OL', 'LI', 'IMG',
]);

export function sanitizeRichHtml(value = '') {
  if (typeof window === 'undefined') return String(value);

  const doc = new DOMParser().parseFromString(String(value), 'text/html');

  const cleanNode = (node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) return;

      if (child.nodeType !== Node.ELEMENT_NODE) {
        child.remove();
        return;
      }

      if (!ALLOWED_TAGS.has(child.tagName)) {
        child.replaceWith(...child.childNodes);
        return;
      }

      [...child.attributes].forEach((attribute) => {
        const name = attribute.name.toLowerCase();

        if (child.tagName === 'IMG' && name === 'src') {
          const safeImage = /^data:image\/(?:png|jpeg|webp);base64,/i.test(
            attribute.value
          );

          if (!safeImage) child.removeAttribute('src');
          return;
        }

        if (child.tagName === 'IMG' && name === 'alt') return;

        child.removeAttribute(attribute.name);
      });

      if (child.tagName === 'IMG' && !child.getAttribute('src')) {
        child.remove();
        return;
      }

      cleanNode(child);
    });
  };

  cleanNode(doc.body);
  return doc.body.innerHTML.replace(/\u200B/g, '');
}

export function RichContent({ html = '', className = '' }) {
  const safeHtml = sanitizeRichHtml(html);

  return (
    <div
      className={className}
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
}

const TOOLBAR_BUTTON =
  'rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-semibold text-slate-700 hover:border-academy-600 hover:bg-academy-50 disabled:opacity-50';

const ACTIVE_TOOLBAR_BUTTON =
  'border-academy-700 bg-academy-100 text-academy-950 ring-1 ring-academy-600';

export default function RichQuestionEditor({
  value = '',
  onChange,
  placeholder = 'Write your question here...',
  dir = 'ltr',
  minHeight = '120px',
}) {
  const editorRef = useRef(null);
  const imageInputRef = useRef(null);
  const [imageBusy, setImageBusy] = useState(false);
  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    underline: false,
    superscript: false,
    subscript: false,
  });

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;

    // Never overwrite DOM while the user is actively editing inside it
    if (document.activeElement === editor) return;

    const safeValue = sanitizeRichHtml(value);
    const currentClean = sanitizeRichHtml(editor.innerHTML);
    if (currentClean !== safeValue) {
      editor.innerHTML = safeValue;
    }
  }, [value]);

  const findAncestorTag = (tagNames) => {
    const editor = editorRef.current;
    const sel = window.getSelection();
    if (!editor || !sel || !sel.rangeCount) return null;

    let node = sel.anchorNode;
    let matched = null;

    while (node && node !== editor) {
      if (node.nodeType === Node.ELEMENT_NODE && tagNames.includes(node.tagName)) {
        matched = node;
      }
      node = node.parentNode;
    }

    return matched;
  };

  const syncActiveFormats = () => {
    try {
      setActiveFormats({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        superscript: Boolean(findAncestorTag(['SUP'])) || document.queryCommandState('superscript'),
        subscript: Boolean(findAncestorTag(['SUB'])) || document.queryCommandState('subscript'),
      });
    } catch {
      // Ignore if selection is outside editor
    }
  };

  const publishChange = () => {
    if (!editorRef.current) return;
    onChange?.(sanitizeRichHtml(editorRef.current.innerHTML));
  };

  const exitInlineTag = (tagNames) => {
    const editor = editorRef.current;
    const sel = window.getSelection();
    const targetTag = findAncestorTag(tagNames);
    if (!editor || !sel || !targetTag || !targetTag.parentNode) return false;

    // Remove empty <sup></sup> / <sub></sub> if user toggled without typing inside
    const parent = targetTag.parentNode;
    const isEmpty = targetTag.textContent.replace(/\u200B/g, '') === '';

    const space = document.createTextNode('\u200B');
    parent.insertBefore(space, targetTag.nextSibling);

    if (isEmpty) {
      targetTag.remove();
    }

    const range = document.createRange();
    range.setStartAfter(space);
    range.collapse(true);
    sel.removeAllRanges();
    sel.addRange(range);
    return true;
  };

  const runCommand = (command, argument = null) => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();

    const sel = window.getSelection();

    if (command === 'superscript' || command === 'subscript') {
      const tag = command === 'superscript' ? 'SUP' : 'SUB';
      const insideTag = findAncestorTag([tag]);

      if (sel && sel.isCollapsed && insideTag) {
        exitInlineTag([tag]);
      } else {
        document.execCommand(command, false, argument);
      }
    } else if (command === 'removeFormat') {
      document.execCommand('removeFormat', false, null);
      exitInlineTag(['SUP', 'SUB', 'B', 'STRONG', 'I', 'EM', 'U']);
    } else {
      document.execCommand(command, false, argument);
    }

    publishChange();
    syncActiveFormats();
  };

  const insertText = (text) => {
    editorRef.current?.focus();
    document.execCommand('insertText', false, text);
    publishChange();
    syncActiveFormats();
  };

  const keepFocus = (event) => {
    event.preventDefault();
  };

  const insertImage = async (file) => {
    if (!file) return;

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      window.alert('Please choose a PNG, JPG or WebP image.');
      return;
    }

    setImageBusy(true);

    try {
      const image = new Image();
      const source = URL.createObjectURL(file);

      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = reject;
        image.src = source;
      });

      const maxDimension = 700;
      const scale = Math.min(
        1,
        maxDimension / Math.max(image.width, image.height)
      );

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));

      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0, canvas.width, canvas.height);

      URL.revokeObjectURL(source);

      let dataUrl = '';
      let quality = 0.65;

      for (let attempt = 0; attempt < 6; attempt += 1) {
        dataUrl = canvas.toDataURL('image/jpeg', quality);
        const approximateBytes = Math.ceil((dataUrl.length * 3) / 4);

        if (approximateBytes <= 28000) break;
        quality -= 0.08;
      }

      const approximateBytes = Math.ceil((dataUrl.length * 3) / 4);

      if (approximateBytes > 28000) {
        window.alert(
          'This image is too large after compression. Please use a smaller image.'
        );
        return;
      }

      editorRef.current?.focus();
      document.execCommand(
        'insertHTML',
        false,
        `<img src="${dataUrl}" alt="Question illustration">`
      );
      publishChange();
    } catch {
      window.alert('Unable to process this image. Please try another file.');
    } finally {
      setImageBusy(false);
      if (imageInputRef.current) imageInputRef.current.value = '';
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-300 bg-white focus-within:border-academy-600 focus-within:ring-2 focus-within:ring-academy-100">
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50 p-2">
        <button
          type="button"
          onMouseDown={keepFocus}
          className={`${TOOLBAR_BUTTON} ${activeFormats.bold ? ACTIVE_TOOLBAR_BUTTON : ''}`}
          title="Bold"
          onClick={() => runCommand('bold')}
        >
          B
        </button>
        <button
          type="button"
          onMouseDown={keepFocus}
          className={`${TOOLBAR_BUTTON} italic ${activeFormats.italic ? ACTIVE_TOOLBAR_BUTTON : ''}`}
          title="Italic"
          onClick={() => runCommand('italic')}
        >
          I
        </button>
        <button
          type="button"
          onMouseDown={keepFocus}
          className={`${TOOLBAR_BUTTON} underline ${activeFormats.underline ? ACTIVE_TOOLBAR_BUTTON : ''}`}
          title="Underline"
          onClick={() => runCommand('underline')}
        >
          U
        </button>

        <span className="mx-1 h-6 w-px bg-slate-300" />

        <button
          type="button"
          onMouseDown={keepFocus}
          className={`${TOOLBAR_BUTTON} ${activeFormats.superscript ? ACTIVE_TOOLBAR_BUTTON : ''}`}
          title="Superscript (click again to exit)"
          onClick={() => runCommand('superscript')}
        >
          x²
        </button>
        <button
          type="button"
          onMouseDown={keepFocus}
          className={`${TOOLBAR_BUTTON} ${activeFormats.subscript ? ACTIVE_TOOLBAR_BUTTON : ''}`}
          title="Subscript (click again to exit)"
          onClick={() => runCommand('subscript')}
        >
          x₂
        </button>
        <button
          type="button"
          onMouseDown={keepFocus}
          className={TOOLBAR_BUTTON}
          title="Normal text / Clear formatting"
          onClick={() => runCommand('removeFormat')}
        >
          Tx
        </button>

        <span className="mx-1 h-6 w-px bg-slate-300" />

        {[
          ['→', 'Right arrow'],
          ['←', 'Left arrow'],
          ['⇌', 'Equilibrium'],
          ['±', 'Plus or minus'],
          ['×', 'Multiplication'],
          ['÷', 'Division'],
          ['√', 'Square root'],
          ['π', 'Pi'],
          ['°', 'Degree'],
          ['≤', 'Less than or equal'],
          ['≥', 'Greater than or equal'],
          ['≠', 'Not equal'],
          ['∞', 'Infinity'],
        ].map(([symbol, description]) => (
          <button
            key={symbol}
            type="button"
            onMouseDown={keepFocus}
            className={TOOLBAR_BUTTON}
            title={description}
            onClick={() => insertText(symbol)}
          >
            {symbol}
          </button>
        ))}

        <span className="mx-1 h-6 w-px bg-slate-300" />

        <button
          type="button"
          onMouseDown={keepFocus}
          className={TOOLBAR_BUTTON}
          disabled={imageBusy}
          onClick={() => imageInputRef.current?.click()}
        >
          {imageBusy ? 'Processing image…' : 'Add image'}
        </button>

        <input
          ref={imageInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(event) => insertImage(event.target.files?.[0])}
        />
      </div>

      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        dir={dir}
        role="textbox"
        aria-multiline="true"
        data-placeholder={placeholder}
        onInput={() => {
          publishChange();
          syncActiveFormats();
        }}
        onKeyUp={syncActiveFormats}
        onMouseUp={syncActiveFormats}
        onBlur={publishChange}
        onPaste={() => {
          window.setTimeout(() => {
            publishChange();
            syncActiveFormats();
          }, 0);
        }}
        className="rich-question-editor w-full overflow-y-auto px-3 py-3 text-sm text-slate-800 outline-none"
        style={{ minHeight }}
      />

      <div className="border-t border-slate-100 px-3 py-1.5 text-[11px] text-slate-500">
        Click x² or x₂ again (or Tx) to return to normal text. Images are compressed before saving.
      </div>
    </div>
  );
}

