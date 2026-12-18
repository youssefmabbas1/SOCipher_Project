// Move existing nodes so file previews, buttons and feedback keep their handlers.
(() => {
  'use strict';
  function sections(summary, investigation, evidence, expanded = false) {
    const group = document.createElement('div');
    group.className = 'resolved-folds';
    if (expanded && investigation) {
      investigation.classList.add('ag-box');
      group.append(investigation);
    }
    for (const [label, content] of [
      ['Summary', summary], ['AI Investigation', investigation], ['SOC 1 Evidence Files', evidence]
    ]) {
      if (!content || (expanded && content === investigation)) continue;
      const item = document.createElement('details');
      const title = document.createElement('summary');
      title.textContent = label;
      content.classList.add('resolved-body');
      item.append(title,content);
      group.append(item);
    }
    return group;
  }
  function mount(incident, manager = false) {
    const hasReport = manager || incident.aiCreated || incident.aiNotes || incident.aiResolved;
    if ((manager || !hasReport) && !['Resolved','Closed'].includes(incident.status)) return;
    if (document.getElementById('resolvedAISlot') || document.querySelector('.resolved-folds')) return;
    const summary = document.getElementById(manager?'inc-class':'inc-summary')?.closest('.card');
    const evidence = document.getElementById(manager?'inc-evidence-image':'detailsEvidence');
    if (!summary || !evidence) return;
    const place = document.createComment('Resolved report');
    const ai = document.createElement('div');
    ai.id = 'resolvedAISlot';
    ai.textContent = document.querySelector('[data-socipher-agent]')?'Loading investigation…':'AI service is offline.';
    if (manager) {
      const row = summary.closest('.two');
      row.before(place);
      row.classList.add('resolved-manager-history');
      const description = document.createElement('p');
      description.className = 'note';
      description.textContent = incident.summary || incident.title;
      summary.prepend(description);
      const oldValue = evidence.parentElement;
      oldValue.previousElementSibling.remove();
      oldValue.remove();
    } else {
      summary.before(place);
      evidence.closest('section.card').remove();
    }
    summary.querySelector('h2')?.remove();
    summary.classList.remove('card');
    place.replaceWith(sections(summary,hasReport ? ai : null,evidence,!manager));
    document.dispatchEvent(new Event('socipher-resolved-report'));
  }
  window.SOCResolved = Object.freeze({ sections, mount });
})();
