import { worklogToMarkdown } from './worklog-markdown';

describe('worklogToMarkdown', () => {
  it('orders entries by date and skips empty sections', () => {
    const markdown = worklogToMarkdown(
      [
        { date: '2026-12-11', done: 'Habits API', learned: '', editable: false },
        { date: '2026-12-10', done: 'Login', learned: 'JWT', editable: false },
      ],
      '2026-12-10',
      '2026-12-11',
      { title: 'Done & learned', done: 'Done', learned: 'Learned', formatDate: (date) => date },
    );

    expect(markdown.indexOf('## 2026-12-10')).toBeLessThan(markdown.indexOf('## 2026-12-11'));
    expect(markdown).toContain('**Learned**\n\nJWT');
    expect(markdown.split('**Learned**').length).toBe(2);
  });
});
