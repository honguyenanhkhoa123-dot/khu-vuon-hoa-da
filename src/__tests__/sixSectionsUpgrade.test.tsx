import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { App } from '../App';

const EMOJI_RE = /\p{Extended_Pictographic}/u;

const mockSite = {
  title: 'Khu vườn hóa đá',
  subtitle: 'Nơi mọi khoảnh khắc đứng yên cùng thời gian',
  cohort: '2023–2026',
  heroImage: './images/hero-default.svg',
  heroCaption: 'Ảnh tập thể 12 Chuyên Hóa',
  repoOwner: 'honguyenanhkhoa123-dot',
  repoName: 'khu-vuon-hoa-da',
  repoBranch: 'main',
  adminPasscodeHash: '65975636671d8bf827fb7d52323ff4528324f23c48d6a27ed0cc89aba2d2ad5f'
};

const mockPosts = [
  {
    id: 'p12',
    grade: 12,
    authorName: 'Quang Minh',
    momentLabel: 'Kỷ yếu',
    tag: 'Ảnh lớp',
    body: 'Kỷ niệm lớp 12 rực rỡ',
    isSpoiler: false,
    createdAt: '2026-11-20T00:00:00Z',
    media: []
  }
];

const mockTeachers = [
  {
    id: 't-gvcn',
    name: 'Cô Nguyễn Minh Anh',
    subject: 'Hóa học',
    roleLabel: 'Giáo viên chủ nhiệm',
    isHomeroom: true,
    quote: 'Phản ứng nào cũng cần đủ nhiệt độ và sự kiên nhẫn.',
    photoUrl: './images/teacher-default.svg',
    createdAt: '2026-11-01T00:00:00Z'
  }
];

const mockMembers = [
  {
    id: 'm-01',
    orderNumber: 1,
    name: 'Trần Quang Minh',
    nickname: 'Minh bàn cuối',
    roleLabel: 'Trùm đề Hữu cơ',
    quote: 'Ngủ năm phút lấy sức làm tiếp đề thi thử.',
    photoUrl: './images/member-default.svg',
    createdAt: '2026-11-01T00:00:00Z'
  },
  {
    id: 'm-02',
    orderNumber: 2,
    name: 'Phạm Linh Chi',
    nickname: 'Chi cân bằng',
    roleLabel: 'Thủ quỹ',
    quote: 'Quỹ lớp luôn cân bằng như phương trình phản ứng.',
    photoUrl: './images/member-default.svg',
    createdAt: '2026-11-01T00:00:00Z'
  }
];

describe('6-section Drive structure (Trang chủ, Giáo viên, Thành viên, Lớp 10/11/12)', () => {
  beforeEach(() => {
    window.location.hash = '';
    sessionStorage.clear();
    localStorage.clear();
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        const s = String(url);
        if (s.includes('site.json')) return Promise.resolve(new Response(JSON.stringify(mockSite), { status: 200 }));
        if (s.includes('posts.json')) return Promise.resolve(new Response(JSON.stringify(mockPosts), { status: 200 }));
        if (s.includes('teachers.json')) return Promise.resolve(new Response(JSON.stringify(mockTeachers), { status: 200 }));
        if (s.includes('members.json')) return Promise.resolve(new Response(JSON.stringify(mockMembers), { status: 200 }));
        return Promise.resolve(new Response('[]', { status: 200 }));
      })
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders 6 navigation sections on Trang chủ with zero login/post UI and zero emojis', async () => {
    const { container } = render(<App />);
    await waitFor(() => expect(screen.getByRole('tab', { name: /Trang chủ/i })).toBeInTheDocument());

    expect(screen.getByRole('tab', { name: /Giáo viên/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Thành viên/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Lớp 10/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Lớp 11/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Lớp 12/i })).toBeInTheDocument();

    // Pure editorial home: NO "Khoảnh khắc mới nhất" feed clutter & NO author names
    expect(screen.queryByText(/Khoảnh khắc mới nhất/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Quang Minh')).not.toBeInTheDocument();

    // Public isolation + zero emoji
    expect(screen.queryByText(/Đăng bài|Đăng nhập|Thêm giáo viên|Thêm thành viên|Admin/i)).not.toBeInTheDocument();
    expect(EMOJI_RE.test(container.textContent || '')).toBe(false);
  });

  it('switches to Giáo viên and Thành viên, filters members without Vietnamese diacritics, and opens detail modal', async () => {
    const user = userEvent.setup();
    render(<App />);
    await waitFor(() => expect(screen.getByRole('tab', { name: /Giáo viên/i })).toBeInTheDocument());

    await user.click(screen.getByRole('tab', { name: /Giáo viên/i }));
    await waitFor(() => expect(screen.getByText('Cô Nguyễn Minh Anh')).toBeInTheDocument());
    expect(screen.getByText('Giáo viên chủ nhiệm')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Thành viên/i }));
    await waitFor(() => expect(screen.getByText('Trần Quang Minh')).toBeInTheDocument());
    expect(screen.getByText('Phạm Linh Chi')).toBeInTheDocument();

    // Accent-insensitive search ("pham linh" matches "Phạm Linh Chi")
    const searchInput = screen.getByLabelText(/Tìm thành viên/i);
    await user.type(searchInput, 'pham linh');
    expect(screen.getByText('Phạm Linh Chi')).toBeInTheDocument();
    expect(screen.queryByText('Trần Quang Minh')).not.toBeInTheDocument();

    // Click card opens member detail modal
    await user.click(screen.getByRole('button', { name: /Xem hồ sơ Phạm Linh Chi/i }));
    await waitFor(() =>
      expect(screen.getByRole('dialog', { name: /Hồ sơ Phạm Linh Chi/i })).toBeInTheDocument()
    );
  });

  it('preserves existing live docs/data/site.json vaults and docs/uploads when sync-docs runs', async () => {
    const modPath = path.resolve('scripts/sync-docs.mjs');
    expect(fs.existsSync(modPath)).toBe(true);
    const { syncDistToDocs } = await import(new URL(`file:///${modPath.replace(/\\/g, '/')}`).href);

    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'kvhd-sync-'));
    const distDir = path.join(tmpRoot, 'dist');
    const docsDir = path.join(tmpRoot, 'docs');
    fs.mkdirSync(path.join(distDir, 'assets'), { recursive: true });
    fs.mkdirSync(path.join(distDir, 'data'), { recursive: true });
    fs.mkdirSync(path.join(docsDir, 'data'), { recursive: true });
    fs.mkdirSync(path.join(docsDir, 'uploads', '2026-12'), { recursive: true });

    fs.writeFileSync(path.join(distDir, 'index.html'), '<html>new</html>');
    fs.writeFileSync(path.join(distDir, 'assets', 'new.js'), 'console.log(1)');
    fs.writeFileSync(path.join(distDir, 'data', 'site.json'), '{"title":"seed-without-vault"}');
    fs.writeFileSync(path.join(distDir, 'data', 'teachers.json'), '[{"id":"new-seed"}]');

    // Existing live docs/data/site.json with vault + live uploaded photo MUST survive!
    fs.writeFileSync(path.join(docsDir, 'data', 'site.json'), '{"title":"live","adminVault":{"ciphertext":"KEEP"}}');
    fs.writeFileSync(path.join(docsDir, 'uploads', '2026-12', 'photo.webp'), 'IMG');

    syncDistToDocs(distDir, docsDir);

    expect(fs.readFileSync(path.join(docsDir, 'index.html'), 'utf8')).toBe('<html>new</html>');
    expect(fs.readFileSync(path.join(docsDir, 'data', 'site.json'), 'utf8')).toContain('KEEP');
    expect(fs.readFileSync(path.join(docsDir, 'data', 'teachers.json'), 'utf8')).toContain('new-seed');
    expect(fs.existsSync(path.join(docsDir, 'uploads', '2026-12', 'photo.webp'))).toBe(true);
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  });
});
