import { normalizeMe, pickWorkspace } from './normalize';

describe('normalizeMe', () => {
  it('maps the API’s c_companies to companies with companyId and companyName', () => {
    const me = normalizeMe({
      id: 7,
      email: 'a@acme.test',
      name: 'Asha',
      c_companies: [
        { id: 12, name: 'Acme' },
        { id: 'w2', name: 'Side project' },
      ],
    });
    expect(me).toEqual({
      id: '7',
      email: 'a@acme.test',
      name: 'Asha',
      avatarUrl: null,
      companies: [
        { companyId: '12', companyName: 'Acme' },
        { companyId: 'w2', companyName: 'Side project' },
      ],
    });
  });

  it('gives an empty workspace list when c_companies is missing', () => {
    expect(normalizeMe({ id: '1', email: 'a@b.test' })?.companies).toEqual([]);
  });

  it('refuses an answer with no id', () => {
    expect(normalizeMe({ email: 'a@b.test' })).toBeNull();
    expect(normalizeMe(null)).toBeNull();
  });
});

describe('pickWorkspace', () => {
  const companies = [
    { companyId: 'a', companyName: 'A' },
    { companyId: 'b', companyName: 'B' },
  ];

  it('keeps the open workspace while the person is still in it', () => {
    expect(pickWorkspace(companies, 'b', 'a')).toBe('b');
  });

  it('falls back to the remembered one, then the first', () => {
    expect(pickWorkspace(companies, 'gone', 'b')).toBe('b');
    expect(pickWorkspace(companies, null, 'gone')).toBe('a');
  });

  it('is null with no workspaces', () => {
    expect(pickWorkspace([], 'a', 'a')).toBeNull();
  });
});
