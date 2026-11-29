import {signal} from '@angular/core';
import {describe, expect, it} from 'vitest';
import {TableSidePanel, type TableSidePanelHost} from './table-side-panel';

/**
 * Une classe de `lib/table/` se teste seule : son type `…Host` dit tout ce qu'elle lit, et un objet qui le
 * satisfait suffit à la construire, sans composant ni `TestBed`.
 */
function createPanel(options: {open?: boolean; pinned?: boolean} = {}) {
  const host: TableSidePanelHost<unknown> = {
    sidePanelOpen: signal(options.open ?? false),
    sidePanelPinned: signal(options.pinned ?? false),
    cellEditing: {editorErrorId: 'ngt-editor-error-7'},
  } as TableSidePanelHost<unknown>;
  return {host, panel: new TableSidePanel(host)};
}

describe('TableSidePanel', () => {
  it('ouvre le panneau, puis le referme au second appel', () => {
    const {host, panel} = createPanel();
    panel.toggleSidePanel();
    expect(host.sidePanelOpen()).toBe(true);
    panel.toggleSidePanel();
    expect(host.sidePanelOpen()).toBe(false);
  });

  it('demander un autre onglet le montre sans refermer le panneau', () => {
    const {host, panel} = createPanel({open: true});
    panel.toggleSidePanel('filters');
    expect(panel.sidePanelTab()).toBe('filters');
    expect(host.sidePanelOpen()).toBe(true);
  });

  it('un clic à l’extérieur ferme le panneau, sauf s’il est fixé', () => {
    const outside = document.createElement('button');
    document.body.append(outside);
    const click = {target: outside} as unknown as Event;

    const free = createPanel({open: true});
    free.panel.onDocumentClick(click);
    expect(free.host.sidePanelOpen()).toBe(false);

    const pinned = createPanel({open: true, pinned: true});
    pinned.panel.onDocumentClick(click);
    expect(pinned.host.sidePanelOpen()).toBe(true);
    outside.remove();
  });

  it('dérive l’identifiant du panneau de celui de l’éditeur', () => {
    expect(createPanel().panel.sidePanelId).toBe('ngt-side-panel-7');
  });
});
