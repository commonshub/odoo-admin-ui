/**
 * Minimal, dependency-free HTML sanitizer for vendor-supplied note fields.
 *
 * `bill.narration` comes from untrusted PEPPOL/vendor data and is rendered with
 * dangerouslySetInnerHTML, so it must be sanitized first. We parse the markup
 * with the browser's DOMParser, then walk the tree keeping only a small
 * whitelist of formatting tags and stripping every attribute (other than a safe
 * href on <a>). Anything not on the whitelist is replaced by its text content,
 * so the note still reads correctly — just without the dangerous bits.
 */

const ALLOWED_TAGS = new Set([
  'P', 'BR', 'STRONG', 'B', 'EM', 'I', 'U', 'UL', 'OL', 'LI', 'SPAN', 'A',
]);

function isSafeUrl(url) {
  return /^(https?:|mailto:)/i.test(String(url).trim());
}

function clean(node, doc) {
  // Iterate over a snapshot — we mutate the tree as we go.
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === Node.ELEMENT_NODE) {
      if (!ALLOWED_TAGS.has(child.tagName)) {
        // Disallowed element (script, img, iframe, …) → keep only its text.
        child.replaceWith(doc.createTextNode(child.textContent));
        continue;
      }

      for (const attr of Array.from(child.attributes)) {
        const keepHref =
          child.tagName === 'A' &&
          attr.name.toLowerCase() === 'href' &&
          isSafeUrl(attr.value);
        if (!keepHref) child.removeAttribute(attr.name);
      }

      if (child.tagName === 'A' && child.getAttribute('href')) {
        child.setAttribute('rel', 'noopener noreferrer');
        child.setAttribute('target', '_blank');
      }

      clean(child, doc);
    } else if (child.nodeType !== Node.TEXT_NODE) {
      // Drop comments, processing instructions, etc.
      child.remove();
    }
  }
}

export function sanitizeHtml(dirty) {
  if (!dirty || typeof dirty !== 'string') return '';
  // DOMParser is only available in the browser; bail out safely elsewhere.
  if (typeof DOMParser === 'undefined') return '';
  const doc = new DOMParser().parseFromString(dirty, 'text/html');
  clean(doc.body, doc);
  return doc.body.innerHTML;
}
