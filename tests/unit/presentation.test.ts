import { describe, expect, it } from 'vitest';
import { toolRegistry } from '@/domain/registry';
import { toolPresentations, taskGroups } from '@/domain/registry/presentation';

describe('tool presentation coverage', () => {
  it('defines a deliberate presentation and help destination for every available tool in the 6 unified categories', () => {
    expect(taskGroups.map((g) => g.id)).toEqual([
      'billing-documents',
      'gst-salary',
      'pricing-business',
      'loans-finance',
      'qr-marketing',
      'files-utilities',
    ]);
    for (const tool of toolRegistry) {
      const p = toolPresentations[tool.id];
      expect(p, tool.id).toBeDefined();
      expect(p.helpPath).toBe(`/tools/${tool.slug}/help`);
      expect(taskGroups.map((g) => g.id)).toContain(p.group);
      const all = [
        ...p.primaryFields,
        ...p.conditionalFields,
        ...p.additionalSections.flatMap((s) => s.fields),
      ];
      expect(new Set(all).size, tool.id).toBe(all.length);
      for (const key of Object.keys(tool.defaultValues as object))
        expect(all, `${tool.id}:${key}`).toContain(key);
    }
  });
  it('keeps common GST and EMI tasks focused', () => {
    expect(toolPresentations['gst-calculator'].primaryFields).toEqual(['amount', 'ratePresetId', 'mode']);
    expect(toolPresentations['emi-calculator'].primaryFields).toHaveLength(3);
  });
});
