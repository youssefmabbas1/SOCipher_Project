// Render only stored attachment payloads. A filename is never treated as a URL.
(function () {
  'use strict';
  const states = new WeakMap();
  const clean = value => typeof value === 'string' ? value.trim() : '';
  const first = (...values) => values.map(clean).find(Boolean) || '';
  const imageTypes = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp']);
  const textTypes = new Set(['text/plain', 'text/csv', 'application/json', 'message/rfc822', 'application/xml', 'text/xml']);
  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }
  function styles() {
    if (document.getElementById('socEvidenceStyles')) return;
    const style = document.createElement('style'); style.id = 'socEvidenceStyles';
    style.textContent = '.soc-evidence-list{display:grid;gap:14px;min-width:0}.soc-evidence-card{margin:0;padding:14px;border:1px solid #30496f;border-radius:10px;background:#0c172a;min-width:0}.soc-evidence-card figcaption{font-weight:600;color:#e8f1ff;font-size:13px;overflow-wrap:anywhere}.soc-evidence-meta{color:#91aacd;font-size:11px;margin:5px 0 0}.soc-evidence-description{white-space:pre-wrap;overflow-wrap:anywhere;color:#b7cdec;font-size:12px}.soc-evidence-image{display:block;max-width:100%;width:auto;max-height:300px;object-fit:contain;border-radius:7px;margin:12px 0}.soc-evidence-pdf{display:block;width:100%;height:300px;border:1px solid #30496f;border-radius:7px;margin:12px 0;background:#f3f4f6}.soc-evidence-text{margin:12px 0;padding:12px;max-height:240px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;border:1px solid #30496f;border-radius:7px;background:#081220;color:#cde1ff;font:12px/1.6 ui-monospace,monospace}.soc-evidence-links{display:flex;flex-wrap:wrap;gap:16px;margin-top:12px}.soc-evidence-links a{color:#7dd3fc!important;font-size:12px;text-decoration:underline!important}.soc-evidence-empty{font-size:13px;color:#93accd;margin:0}.soc-evidence-list>*{min-width:0}';
    document.head.append(style);
  }
  function decode(value, mimeHint) {
    const match = /^data:([^;,]*)(;base64)?,([\s\S]*)$/i.exec(clean(value));
    if (!match) return null;
    try {
      const recordedType = (match[1] || '').toLowerCase();
      const type = ((!recordedType || recordedType === 'application/octet-stream') && mimeHint ? mimeHint : recordedType || 'application/octet-stream').toLowerCase().split(';')[0];
      let bytes;
      if (match[2]) {
        const binary = atob(match[3].replace(/\s/g, ''));
        bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
      } else bytes = new TextEncoder().encode(decodeURIComponent(match[3]));
      return { bytes, type };
    } catch { return null; }
  }
  function records(incident) {
    const rows = [];
    const seen = new Set();
    const add = (record, index) => {
      const source = typeof record === 'string' ? { name: /^data:/i.test(record) ? '' : record, dataUrl: /^data:/i.test(record) ? record : '' } : record;
      if (!source || typeof source !== 'object') return;
      const payload = first(source.dataUrl, source.imageData, source.evidenceImage, source.data, source.content);
      const name = first(source.name, source.fileName, source.evidenceName) || ('Attachment ' + (index + 1));
      const description = first(source.description, source.text, source.note);
      const mime = first(source.mimeType, source.type);
      const identity = JSON.stringify([name, payload || description]);
      if (seen.has(identity)) return;
      seen.add(identity);
      rows.push({ name, description, payload, mime, uploadedAt: source.uploadedAt || '', uploadedBy: source.uploadedBy || '' });
    };
    (Array.isArray(incident.evidence) ? incident.evidence : []).forEach(add);
    if (incident.evidenceImage || incident.evidenceName) add({ name: incident.evidenceName || 'Incident screenshot', dataUrl: incident.evidenceImage }, rows.length);
    return rows;
  }
  function revoke(container) {
    for (const url of states.get(container)?.urls || []) URL.revokeObjectURL(url);
  }
  function render(container, incident, options = {}) {
    if (!container || !incident) return;
    styles(); revoke(container);
    const state = { urls: [], token: {} }; states.set(container, state);
    container.replaceChildren(); container.classList.add('soc-evidence-list');
    const items = records(incident);
    if (!items.length) { container.append(element('p', 'soc-evidence-empty', options.emptyText || 'No evidence files are attached to this incident.')); return; }
    for (const item of items) {
      const card = element('figure', 'soc-evidence-card');
      card.append(element('figcaption', '', item.name));
      if (item.uploadedAt || item.uploadedBy) card.append(element('p', 'soc-evidence-meta', [item.uploadedBy, item.uploadedAt].filter(Boolean).join(' · ')));
      if (item.description) card.append(element('p', 'soc-evidence-description', item.description));
      const data = decode(item.payload, item.mime);
      if (!data) {
        card.append(element('p', 'soc-evidence-empty', 'The filename was recorded, but the attachment content is unavailable.'));
        container.append(card); continue;
      }
      const isImage = imageTypes.has(data.type);
      const isPdf = data.type === 'application/pdf';
      const isText = textTypes.has(data.type) || /\.(?:txt|log|csv|json|eml)$/i.test(item.name) && !/(?:html|javascript|svg)/i.test(data.type);
      // Unsafe active formats are downloaded as bytes, never opened inline.
      const safeType = isImage || isPdf || isText ? (isText ? 'text/plain' : data.type) : 'application/octet-stream';
      const file = new Blob([data.bytes], { type: safeType });
      const href = URL.createObjectURL(file); state.urls.push(href);
      if (isImage) {
        const image = element('img', 'soc-evidence-image'); image.src = href; image.alt = item.name; image.loading = 'lazy'; card.append(image);
      } else if (isPdf) {
        const frame = element('iframe', 'soc-evidence-pdf'); frame.src = href; frame.title = item.name + ' PDF preview'; card.append(frame);
      } else if (isText) {
        const preview = element('pre', 'soc-evidence-text', 'Loading file preview…');
        card.append(preview);
        file.text().then(text => { if (states.get(container)?.token === state.token) preview.textContent = text.slice(0, 200000) || '(Empty file)'; });
      }
      const links = element('div', 'soc-evidence-links');
      const download = element('a', '', 'Download file'); download.href = href; download.download = item.name; links.append(download);
      if (isImage || isPdf || isText) { const open = element('a', '', 'Open file'); open.href = href; open.target = '_blank'; open.rel = 'noopener noreferrer'; links.append(open); }
      card.append(links); container.append(card);
    }
  }
  window.SOCEvidence = Object.freeze({ render, records });
})();
