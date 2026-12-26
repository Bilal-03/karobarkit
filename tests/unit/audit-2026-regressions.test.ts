import Decimal from 'decimal.js';
import { describe, expect, it } from 'vitest';

import { calculateBusinessEconomics } from '@/domain/calculations/business-economics';
import { calculateCagr } from '@/domain/calculations/cagr';
import { parseCashFlows, solveXirr } from '@/domain/calculations/finance';
import { calculateHra, hraCalculatorDefaultValues } from '@/domain/calculations/hra';
import { calculateMsmeInterest } from '@/domain/calculations/regulated-utilities';
import { calculateTax, taxCalculatorFields } from '@/domain/calculations/tax';
import { calculateArea } from '@/domain/calculations/utilities/area';
import { amountToIndianWords } from '@/domain/documents/formatting';
import { calculatePurchaseOrder } from '@/domain/documents/workplace';
import { formatIndianNumber } from '@/domain/formatting/indian';
import { calculateVcard } from '@/domain/qr/vcard';
import { calculateWhatsapp } from '@/domain/qr/whatsapp';
import { calculateWifi } from '@/domain/qr/wifi';

function taxDefaults(kind: keyof typeof taxCalculatorFields) {
  return Object.fromEntries(taxCalculatorFields[kind].map((f) => [f.name, f.defaultValue]));
}

describe('2026 full-audit regression tests', () => {
  it('applies flat 10% surcharge for 115BAA and computes MAT surcharge from bookProfit', () => {
    const baa = calculateTax('corporate-tax', {
      ...taxDefaults('corporate-tax'),
      regime: '115baa',
      taxableIncome: '5000000',
      bookProfit: '5000000',
    });
    expect(baa.headline.value).toBe('1258400.00');

    const mat = calculateTax('corporate-tax', {
      ...taxDefaults('corporate-tax'),
      taxPeriod: 'ay-2026-27',
      regime: 'normal-25',
      taxableIncome: '5000000',
      bookProfit: '20000000',
    });
    // 15% of 2Cr = 30L; 7% surcharge = 2.1L; 4% cess = 1.284L => 33,38,400
    expect(mat.headline.value).toBe('3338400.00');

    const ty26 = calculateTax('corporate-tax', {
      ...taxDefaults('corporate-tax'),
      taxPeriod: 'ty-2026-27',
      regime: 'normal-25',
      taxableIncome: '5000000',
      bookProfit: '20000000',
    });
    // 14% of 2Cr = 28L; 7% surcharge = 1.96L; 4% cess = 1.1984L => 31,15,840
    expect(ty26.headline.value).toBe('3115840.00');
  });

  it('uses monthly ₹50,000 TDS rent threshold and supports 194J(a) 2% FTS', () => {
    const belowMonthly = calculateTax('tds', {
      ...taxDefaults('tds'),
      paymentType: 'rent-building',
      paymentAmount: '30000',
      cumulativeAmount: '360000',
    });
    expect(belowMonthly.headline.value).toBe('0.00');

    const aboveMonthly = calculateTax('tds', {
      ...taxDefaults('tds'),
      paymentType: 'rent-building',
      paymentAmount: '55000',
      cumulativeAmount: '55000',
    });
    expect(aboveMonthly.headline.value).toBe('5500.00');

    const fts = calculateTax('tds', {
      ...taxDefaults('tds'),
      paymentType: 'professional-fts',
      paymentAmount: '60000',
      cumulativeAmount: '60000',
    });
    expect(fts.headline.value).toBe('1200.00');
  });

  it('supports house property loss, 87A marginal relief, and standard deduction in in-hand salary', () => {
    const relief = calculateTax('income-tax', {
      ...taxDefaults('income-tax'),
      taxRegime: 'new',
      salaryIncome: '1210000',
      housePropertyIncome: '0',
      otherIncome: '0',
      deductions: '0',
    });
    // Excess over 12L = 10,000 + 4% cess = 10,400
    expect(relief.headline.value).toBe('10400.00');

    const hpLoss = calculateTax('income-tax', {
      ...taxDefaults('income-tax'),
      taxRegime: 'old',
      salaryIncome: '1000000',
      housePropertyIncome: '-200000',
    });
    expect(hpLoss.details.find((d) => d.label.startsWith('Taxable income'))?.value).toBe('800000.00');

    const inHand = calculateTax('in-hand-salary', {
      ...taxDefaults('in-hand-salary'),
      taxRegime: 'new',
      grossAnnualEarnings: '1275000',
      employeePfAnnual: '0',
      professionalTaxAnnual: '0',
    });
    expect(inHand.headline.value).toBe('1275000.00');
    expect(inHand.details.find((d) => d.label === 'Estimated TDS')?.value).toBe('0.00');
  });

  it('caps EDLI at wage ceiling, formats gratuity years as text, and gates 4y 7m eligibility', () => {
    const pf = calculateTax('pf', {
      ...taxDefaults('pf'),
      policyDate: '2026-08-09',
      monthlyBasicDa: '50000',
      wageCeiling: '15000',
      higherWageOption: 'yes',
    });
    expect(pf.details.find((d) => d.label.startsWith('EDLI estimate'))?.value).toBe('75.00');

    const gratIneligible = calculateTax('gratuity', {
      ...taxDefaults('gratuity'),
      completedYears: '4',
      additionalMonths: '7',
    });
    expect(gratIneligible.headline.value).toBe('0.00');
    const yearsMetric = gratIneligible.details.find((d) => d.label === 'Qualifying service (years)');
    expect(yearsMetric?.format).toBe('text');
    expect(yearsMetric?.value).toBe('5 years');

    const gratFixedDeath = calculateTax('gratuity', {
      ...taxDefaults('gratuity'),
      employmentType: 'fixed-term',
      event: 'death',
      completedYears: '0',
      additionalMonths: '6',
    });
    expect(Number(gratFixedDeath.headline.value)).toBeGreaterThan(0);
  });

  it('expands HRA metro cities to 8 in Tax Year 2026-27', () => {
    const base = {
      ...hraCalculatorDefaultValues,
      basicSalary: '600000',
      hraReceived: '400000',
      rentPaid: '400000',
      cityType: 'bengaluru' as const,
      taxRegime: 'old' as const,
    };
    expect(calculateHra({ ...base, assessmentYear: '2026-27' }).headline.value).toBe('240000.00');
    expect(calculateHra({ ...base, assessmentYear: 'ty-2026-27' }).headline.value).toBe('300000.00');
  });

  it('allows manual 44AD submit with blank 44AE fields and caps MSME >45-day agreements', () => {
    const presumptive = calculateTax('presumptive-tax', {
      ...taxDefaults('presumptive-tax'),
      scheme: '44ad',
      turnover: '1000000',
      cashReceiptPercent: '0',
      vehicleCount: '',
      vehicleMonths: '',
    });
    expect(presumptive.headline.value).toBe('60000.00');

    const msme = calculateMsmeInterest(
      {
        principal: '100000',
        invoiceDate: '2026-05-01',
        acceptedDate: '2026-05-01',
        agreedPaymentDays: '90',
        agreementBasis: 'written-agreement',
        paymentDate: '2026-08-11',
        bankRatePercent: '6.25',
        bankRateEffectiveOn: '2026-05-01',
        enterpriseType: 'micro',
      },
      '2026-08-11',
    );
    expect(msme.dueDate).toBe('2026-06-15');
    expect(msme.notice).toContain('capped at the statutory 45-day maximum');
  });

  it('produces loss at 100% RTO, handles same-day/multi-root XIRR, and formats extreme CAGR safely', () => {
    const cod = calculateBusinessEconomics('cod-cost', {
      orderValue: '1200',
      productCost: '500',
      codFee: '25',
      forwardShipping: '70',
      returnShipping: '70',
      rtoRate: '100',
      returnLoss: '40',
      cashCycleCost: '10',
      codFeeOnRto: 'no',
    });
    expect(
      Number(cod.details.find((d) => d.label === 'Expected contribution (per dispatched order)')?.value),
    ).toBe(-190);

    expect(() => parseCashFlows('2024-01-01,-1000\n2024-01-01,1000')).toThrow(/two different dates/i);
    const twoRootFlows = parseCashFlows('2021-01-01,-100\n2022-01-01,230\n2023-01-01,-132');
    const solved = solveXirr(twoRootFlows, new Decimal('10'));
    expect(solved.times(100).toNumber()).toBeCloseTo(10, 6);

    const extreme = calculateCagr({ beginningValue: '100', endingValue: '200', years: '0.0001' });
    expect(() => formatIndianNumber(extreme.percentage)).not.toThrow();
  });

  it('fixes Assam katha, PO decimal rounding, Indian words, Wi-Fi nopass leak, vCard N/URL, and WhatsApp cleaning', () => {
    const assam = calculateArea({ value: '1', fromUnit: 'katha', toUnit: 'sqft', region: 'assam' });
    expect(assam.convertedValue).toBe('2880');

    const po = calculatePurchaseOrder({
      buyerName: 'Buyer',
      buyerAddress: 'Mumbai',
      supplierName: 'Supplier',
      supplierAddress: 'Pune',
      poNumber: 'PO-1',
      poDate: '2026-08-10',
      taxDisplay: 'declared',
      terms: '',
      pageProfile: 'a4',
      footerText: '',
      items: [{ description: 'Item', quantity: '1', unit: 'pcs', unitPrice: '10.10', taxRate: '18' }],
    });
    expect(po.totals?.grandTotal).toBe('11.92');

    expect(amountToIndianWords('1000000000')).toBe('One Hundred Crore Rupees Only');
    expect(amountToIndianWords('1.01')).toBe('One Rupee and One Paisa Only');

    const wifi = calculateWifi({
      ssid: 'Cafe',
      security: 'nopass',
      password: 'SecretOldPassword!',
      hidden: false,
    });
    expect(wifi.payload).toBe('WIFI:T:nopass;S:Cafe;H:false;;');
    expect(wifi.passwordPresent).toBe(false);

    const vcard = calculateVcard({
      fullName: 'Aarav Sharma',
      organization: 'Shop',
      phone: '+919876543210',
      email: 'a@b.com',
      website: 'https://example.com/?a=1;b=2,3',
      address: 'Pune',
      note: 'Hello',
    });
    expect(vcard.payload).toContain('N:Sharma;Aarav;;;');
    expect(vcard.payload).toContain('URL:https://example.com/?a=1;b=2,3');

    const wa = calculateWhatsapp({
      countryCode: '91',
      phone: '+91 09876543210',
      message: 'Line 1\nLine 2',
    });
    expect(wa.internationalNumber).toBe('919876543210');
  });
});
