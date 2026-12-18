// Actual L1 context carried by the shared incident and its linked alert.
(function () {
  'use strict';

  const text = value => typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
  const firstText = (...values) => values.map(text).find(Boolean) || '';
  const imageData = value => typeof value === 'string' && /^data:image\/(?:png|jpeg);base64,[a-z0-9+/=\s]+$/i.test(value) ? value : '';
  const element = (tag, className, content) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content) node.textContent = content;
    return node;
  };

  function noteTexts(value) {
    if (Array.isArray(value)) return value.flatMap(noteTexts);
    if (value && typeof value === 'object') return [firstText(value.text, value.note, value.body)].filter(Boolean);
    return [text(value)].filter(Boolean);
  }

  function linkedAlertNotes(incident) {
    const logIds = new Set([incident.logId, incident.sourceLogId].map(text).filter(Boolean));
    const alertId = text(incident.alertId);
    return (window.SOCStore?.getAlerts?.() || [])
      .filter(alert => alertId && text(alert.id) === alertId || logIds.size && logIds.has(text(alert.logId)))
      .flatMap(alert => noteTexts(alert.notes));
  }

  function field(title, values, emptyMessage) {
    const section = element('section', 'handoff-field');
    section.appendChild(element('h3', '', title));
    const lines = values.filter(Boolean);
    if (!lines.length) section.appendChild(element('p', 'handoff-empty', emptyMessage));
    else lines.forEach(value => section.appendChild(element('p', 'handoff-text', value)));
    return section;
  }

  function evidenceAttachment(parent, data, name, description) {
    const attachment = element('figure', 'handoff-attachment');
    attachment.appendChild(element('figcaption', '', name || 'Attached evidence'));
    if (data) {
      const image = element('img');
      image.src = data;
      image.alt = name || 'Screenshot attached by SOC1';
      image.loading = 'lazy';
      const download = element('a', '', 'Download ' + (name || 'attached evidence'));
      download.href = data;
      download.download = name || (/^data:image\/jpeg;/i.test(data) ? 'incident-evidence.jpg' : 'incident-evidence.png');
      attachment.append(image, download);
    }
    if (description) attachment.appendChild(element('p', 'handoff-text', description));
    parent.appendChild(attachment);
  }

  function renderEvidence(incident) {
    const section = element('section', 'handoff-field handoff-evidence');
    section.appendChild(element('h3', '', 'Attached evidence'));
    if (window.SOCEvidence) {
      const attachments = element('div');
      window.SOCEvidence.render(attachments, incident);
      section.appendChild(attachments);
      return section;
    }
    let count = 0;
    const primaryImage = imageData(incident.evidenceImage);
    const primaryName = text(incident.evidenceName);
    if (primaryImage || primaryName) {
      evidenceAttachment(section, primaryImage, primaryName || 'Incident screenshot', primaryImage ? '' : 'A filename was recorded, but no supported image is attached.');
      count++;
    }
    const seen = new Set([primaryImage, primaryName].filter(Boolean));
    for (const record of Array.isArray(incident.evidence) ? incident.evidence : []) {
      if (typeof record === 'string') {
        const value = text(record);
        if (!value || seen.has(value)) continue;
        const data = imageData(value);
        evidenceAttachment(section, data, data ? 'Attached screenshot' : value, '');
        seen.add(value);
        count++;
      } else if (record && typeof record === 'object' && !Array.isArray(record)) {
        // Only preview an explicitly embedded supported image. Filenames and paths
        // remain metadata; they are never turned into guessed download URLs.
        const data = [record.dataUrl, record.imageData, record.evidenceImage, record.data].map(imageData).find(Boolean) || '';
        const name = firstText(record.name, record.fileName, record.evidenceName);
        const description = firstText(record.description, record.text, record.note);
        if (!data && !name && !description) continue;
        const identity = data || JSON.stringify([name, description]);
        if (seen.has(identity) || !data && name && seen.has(name) && !description) continue;
        evidenceAttachment(section, data, name || 'Evidence record', description);
        seen.add(identity);
        count++;
      }
    }
    if (!count) section.appendChild(element('p', 'handoff-empty', 'No evidence was attached to this incident.'));
    return section;
  }

  window.renderSoc1Handoff = function (container, incident) {
    if (!container || !incident) return;
    container.replaceChildren();
    container.classList.add('soc1-handoff');
    const heading = element('h2', '', 'SOC1 Handoff');
    heading.id = (container.id || 'soc1-handoff') + '-title';
    container.setAttribute('aria-labelledby', heading.id);
    const metadata = [
      incident.reporter ? 'Reported by ' + text(incident.reporter) : '',
      incident.escalated ? 'Escalated by ' + text(incident.escalated) : '',
      incident.escalatedAt ? 'Escalated ' + text(incident.escalatedAt) : ''
    ].filter(Boolean).join(' · ');
    container.appendChild(heading);
    if (metadata) container.appendChild(element('p', 'handoff-meta', metadata));
    const grid = element('div', 'handoff-grid');
    const notes = [...new Set([
      ...noteTexts(incident.investigationNotes),
      ...noteTexts(incident.l1Notes),
      ...linkedAlertNotes(incident)
    ])];
    grid.append(
      field('Description', [firstText(incident.summary, incident.description)], 'No incident description was provided.'),
      field('SOC1 notes', notes, 'No SOC1 investigation notes were recorded.'),
      field('Escalation reason', [firstText(incident.tier1, incident.escalationReason)], 'No escalation reason was recorded.'),
      renderEvidence(incident)
    );
    container.appendChild(grid);
  };
})();
