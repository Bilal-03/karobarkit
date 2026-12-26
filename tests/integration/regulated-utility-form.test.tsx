import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { RegulatedUtilityForm } from '@/components/tooling/regulated-utility-form';
import { depreciationTool } from '@/domain/registry';

describe('regulated utility form', () => {
  it('switches depreciation modes without changing the page shell', async () => {
    const user = userEvent.setup();
    render(<RegulatedUtilityForm kind="depreciation" tool={depreciationTool} />);
    await user.click(screen.getByRole('button', { name: 'Fill example' }));

    await user.click(screen.getByRole('button', { name: 'Calculate' }));
    expect(await screen.findByText(/Illustrative depreciation/)).toBeInTheDocument();
    expect(screen.getByText(/Companies Act \/ SLM/)).toBeInTheDocument();

    await user.selectOptions(screen.getByRole('combobox', { name: 'Policy mode' }), 'income-tax');
    expect(screen.getByRole('combobox', { name: 'Method' })).toHaveValue('wdv');
    expect(screen.getByText(/The modes stay separate/)).toBeInTheDocument();
  });
});
