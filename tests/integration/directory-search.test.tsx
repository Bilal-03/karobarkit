import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { LiveToolSearch, parseDirectorySearchParams } from '@/components/search/live-tool-search';
import { toolDiscoveryIndex } from '@/domain/registry';

describe('unified directory search', () => {
  it('maps legacy category and group URL params cleanly to unified task groups', () => {
    expect(
      parseDirectorySearchParams(
        new URLSearchParams(
          'q=gst%20bill&category=gst-tax&type=calculator&execution=local&regulated=regulated',
        ),
      ),
    ).toEqual({
      group: 'gst-salary',
      query: 'gst bill',
      kind: 'calculator',
      execution: 'local',
      regulated: 'regulated',
    });
    expect(
      parseDirectorySearchParams(
        new URLSearchParams('category=not-a-category&type=unknown&execution=remote&regulated=maybe'),
      ),
    ).toEqual({
      group: 'all',
      query: '',
      kind: 'all',
      execution: 'all',
      regulated: 'all',
    });
  });

  it('renders every tool immediately grouped by category with no pagination button', async () => {
    const user = userEvent.setup();
    const totalBrowsable = toolDiscoveryIndex.length + 1; // + Decision Workbench
    render(<LiveToolSearch id="directory-search" tools={toolDiscoveryIndex} variant="directory" />);

    expect(screen.getByText(`${totalBrowsable} tools`)).toHaveAttribute('aria-live', 'polite');
    expect(screen.queryByRole('button', { name: 'Show more tools' })).not.toBeInTheDocument();
    expect(document.querySelectorAll('.tool-card')).toHaveLength(totalBrowsable);

    await user.click(screen.getByRole('button', { name: 'Billing & Documents' }));
    expect(screen.getByRole('region', { name: 'Three-step billing workflow' })).toBeInTheDocument();
    expect(document.querySelectorAll('.tool-card')).toHaveLength(15);

    const input = screen.getByRole('searchbox', { name: 'Search tools' });
    await user.type(input, 'gst');
    expect(document.querySelectorAll('.tool-card').length).toBeGreaterThan(0);
    await user.clear(input);
    expect(document.querySelectorAll('.tool-card')).toHaveLength(15);
  });
});
