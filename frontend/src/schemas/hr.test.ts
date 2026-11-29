import { employeeSchema, leaveRequestSchema } from './hr';

describe('hr schemas', () => {
  it('rejects a leave request that ends before it starts', () => {
    const r = leaveRequestSchema.safeParse({
      type: 'annual',
      from: '2026-05-10',
      to: '2026-05-09',
      reason: 'Trip',
    });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe('validation.endBeforeStart');
  });

  it('validates the CNIC format but allows it empty', () => {
    const base = {
      designation: 'Agent',
      department: 'support',
      joiningDate: '2025-01-01',
      address: '',
      emergencyContact: '',
      bankAccount: '',
      basicSalary: 50000,
      allowances: { house: 0, transport: 0, medical: 0 },
      taxPercent: 0,
    } as const;
    expect(employeeSchema.safeParse({ ...base, cnic: '' }).success).toBe(true);
    expect(employeeSchema.safeParse({ ...base, cnic: '42101-1234567-1' }).success).toBe(true);
    expect(employeeSchema.safeParse({ ...base, cnic: '4210112345671' }).success).toBe(false);
  });
});
