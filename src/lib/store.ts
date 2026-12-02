import type {
  AuthSession,
  DraftMemberInput,
  DraftPostInput,
  DraftTeacherInput,
  MediaItem,
  MemberProfile,
  Post,
  SiteSettings,
  TeacherProfile
} from '../types/zine';
import {
  GitHubAuthError,
  readJsonFile,
  updateJsonFileWithRetry,
  uploadBinaryFile,
  verifyRepoToken,
  type RepoConfig
} from './githubApi';
import { encryptSecretWithPasscode, sha256Hex } from './crypto';
import {
  blobToBase64,
  blobToDataUrl,
  compressImageFile,
  isVideoFile
} from './media';

const LOCAL_POSTS_KEY = 'kvhd_local_posts_v1';
const LOCAL_SITE_KEY = 'kvhd_local_site_v1';
const LOCAL_TEACHERS_KEY = 'kvhd_local_teachers_v1';
const LOCAL_MEMBERS_KEY = 'kvhd_local_members_v1';

function repoConfigOf(site: SiteSettings): RepoConfig {
  return {
    owner: site.repoOwner,
    repo: site.repoName,
    branch: site.repoBranch
  };
}

function makeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

function safeLocalStorageSet(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

async function makePreviewUrl(blob: Blob): Promise<string> {
  if (typeof URL.createObjectURL === 'function') {
    return URL.createObjectURL(blob);
  }
  return blobToDataUrl(blob);
}

async function fetchStaticJson<T>(relativePath: string): Promise<T> {
  const res = await fetch(relativePath, { cache: 'no-cache' });
  if (!res.ok) {
    throw new Error(`Không tải được dữ liệu ${relativePath}`);
  }
  return (await res.json()) as T;
}

async function fetchOptionalStaticArray<T>(relativePath: string): Promise<T[]> {
  try {
    const res = await fetch(relativePath, { cache: 'no-cache' });
    if (!res.ok) return [];
    const data = (await res.json()) as unknown;
    return Array.isArray(data) ? (data as T[]) : [];
  } catch {
    return [];
  }
}

async function readOptionalGitHubArray<T>(
  cfg: RepoConfig,
  token: string,
  repoPath: string,
  fallback: T[]
): Promise<T[]> {
  try {
    const res = await readJsonFile<T[]>(cfg, token, repoPath);
    return Array.isArray(res.data) ? res.data : fallback;
  } catch (err) {
    if (err instanceof GitHubAuthError) throw err;
    return fallback;
  }
}

async function uploadPortraitImage(
  file: File,
  folder: 'teachers' | 'members',
  site: SiteSettings,
  session: AuthSession,
  onPreviewUrl?: (repoRelUrl: string, localPreviewUrl: string) => void
): Promise<string> {
  const compressed = await compressImageFile(file, 1200, 0.84);
  const id = makeId(folder === 'teachers' ? 'teacher' : 'member');
  if (session.mode === 'github' && session.token) {
    const relPath = `uploads/${folder}/${id}.${compressed.ext}`;
    const base64 = await blobToBase64(compressed.blob);
    await uploadBinaryFile(
      repoConfigOf(site),
      session.token,
      `docs/${relPath}`,
      base64,
      `media: upload ${folder} portrait ${id}`
    );
    const relUrl = `./${relPath}`;
    onPreviewUrl?.(relUrl, await makePreviewUrl(compressed.blob));
    return relUrl;
  }
  return blobToDataUrl(compressed.blob);
}

export async function loadInitialData(session: AuthSession | null): Promise<{
  site: SiteSettings;
  posts: Post[];
  teachers: TeacherProfile[];
  members: MemberProfile[];
  authExpired?: boolean;
}> {
  const [staticSite, staticPosts, staticTeachers, staticMembers] = await Promise.all([
    fetchStaticJson<SiteSettings>('./data/site.json'),
    fetchStaticJson<Post[]>('./data/posts.json'),
    fetchOptionalStaticArray<TeacherProfile>('./data/teachers.json'),
    fetchOptionalStaticArray<MemberProfile>('./data/members.json')
  ]);

  if (session?.mode === 'github' && session.token) {
    try {
      const cfg = repoConfigOf(staticSite);
      const [ghSite, ghPosts, ghTeachers, ghMembers] = await Promise.all([
        readJsonFile<SiteSettings>(cfg, session.token, 'docs/data/site.json'),
        readJsonFile<Post[]>(cfg, session.token, 'docs/data/posts.json'),
        readOptionalGitHubArray<TeacherProfile>(
          cfg,
          session.token,
          'docs/data/teachers.json',
          staticTeachers
        ),
        readOptionalGitHubArray<MemberProfile>(
          cfg,
          session.token,
          'docs/data/members.json',
          staticMembers
        )
      ]);
      return {
        site: ghSite.data,
        posts: ghPosts.data,
        teachers: ghTeachers,
        members: ghMembers
      };
    } catch (err) {
      if (err instanceof GitHubAuthError) {
        return {
          site: staticSite,
          posts: staticPosts,
          teachers: staticTeachers,
          members: staticMembers,
          authExpired: true
        };
      }
      return {
        site: staticSite,
        posts: staticPosts,
        teachers: staticTeachers,
        members: staticMembers
      };
    }
  }

  if (session?.mode === 'local') {
    const rawSite = localStorage.getItem(LOCAL_SITE_KEY);
    const rawPosts = localStorage.getItem(LOCAL_POSTS_KEY);
    const rawTeachers = localStorage.getItem(LOCAL_TEACHERS_KEY);
    const rawMembers = localStorage.getItem(LOCAL_MEMBERS_KEY);
    return {
      site: rawSite ? (JSON.parse(rawSite) as SiteSettings) : staticSite,
      posts: rawPosts ? (JSON.parse(rawPosts) as Post[]) : staticPosts,
      teachers: rawTeachers ? (JSON.parse(rawTeachers) as TeacherProfile[]) : staticTeachers,
      members: rawMembers ? (JSON.parse(rawMembers) as MemberProfile[]) : staticMembers
    };
  }

  return {
    site: staticSite,
    posts: staticPosts,
    teachers: staticTeachers,
    members: staticMembers
  };
}

export async function createPost(
  input: DraftPostInput,
  site: SiteSettings,
  session: AuthSession,
  onProgress?: (pct: number) => void,
  onPreviewUrl?: (repoRelUrl: string, localPreviewUrl: string) => void
): Promise<Post[]> {
  const now = new Date();
  const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const mediaItems: MediaItem[] = [];
  const totalSteps = Math.max(1, input.files.length + 1);
  let completed = 0;

  const tick = () => {
    completed += 1;
    onProgress?.(Math.min(100, Math.round((completed / totalSteps) * 100)));
  };

  for (const file of input.files) {
    const isVid = isVideoFile(file);
    const itemId = makeId(isVid ? 'vid' : 'img');

    if (session.mode === 'github' && session.token) {
      const cfg = repoConfigOf(site);
      let uploadBlob: Blob;
      let ext: string;

      if (isVid) {
        ext = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : 'mp4';
        uploadBlob = file;
      } else {
        const compressed = await compressImageFile(file);
        ext = compressed.ext;
        uploadBlob = compressed.blob;
      }

      const base64 = await blobToBase64(uploadBlob);
      const relPath = `uploads/${ym}/${itemId}.${ext}`;
      await uploadBinaryFile(
        cfg,
        session.token,
        `docs/${relPath}`,
        base64,
        `media: upload ${itemId}.${ext} for Lop ${input.grade}`
      );

      const relUrl = `./${relPath}`;
      const localUrl = await makePreviewUrl(uploadBlob);
      onPreviewUrl?.(relUrl, localUrl);

      mediaItems.push({
        id: itemId,
        type: isVid ? 'video' : 'image',
        url: relUrl,
        alt: input.momentLabel || `Kỷ niệm Lớp ${input.grade}`
      });
    } else {
      const blob = isVid ? file : (await compressImageFile(file, 1080, 0.78)).blob;
      const url = isVid ? await makePreviewUrl(blob) : await blobToDataUrl(blob);
      mediaItems.push({
        id: itemId,
        type: isVid ? 'video' : 'image',
        url,
        alt: input.momentLabel || `Kỷ niệm Lớp ${input.grade}`
      });
    }

    tick();
  }

  const newPost: Post = {
    id: makeId(`post-${input.grade}`),
    grade: input.grade,
    title: input.title?.trim() || undefined,
    authorName: input.authorName?.trim() || undefined,
    momentLabel: input.momentLabel?.trim() || undefined,
    tag: input.tag,
    body: input.body.trim(),
    isSpoiler: input.isSpoiler,
    createdAt: now.toISOString(),
    media: mediaItems
  };

  if (session.mode === 'github' && session.token) {
    const updated = await updateJsonFileWithRetry<Post[]>(
      repoConfigOf(site),
      session.token,
      'docs/data/posts.json',
      (list) => [newPost, ...list],
      `feat: add Lop ${input.grade} article${newPost.title ? ` (${newPost.title})` : ''}`
    );
    tick();
    return updated;
  }

  const existingRaw = localStorage.getItem(LOCAL_POSTS_KEY);
  const existing = existingRaw
    ? (JSON.parse(existingRaw) as Post[])
    : await fetchStaticJson<Post[]>('./data/posts.json');
  const next = [newPost, ...existing];
  safeLocalStorageSet(LOCAL_POSTS_KEY, JSON.stringify(next));
  tick();
  return next;
}

export async function updatePostAdmin(
  postId: string,
  patch: Partial<
    Pick<Post, 'grade' | 'tag' | 'hidden' | 'media' | 'isSpoiler' | 'title' | 'momentLabel' | 'body'>
  >,
  site: SiteSettings,
  session: AuthSession
): Promise<Post[]> {
  if (session.role !== 'admin') {
    throw new Error('Chỉ Admin mới có quyền chỉnh sửa bài viết.');
  }

  const applyPatch = (list: Post[]) =>
    list.map((p) => (p.id === postId ? { ...p, ...patch } : p));

  if (session.mode === 'github' && session.token) {
    return updateJsonFileWithRetry<Post[]>(
      repoConfigOf(site),
      session.token,
      'docs/data/posts.json',
      applyPatch,
      `admin: update post ${postId}`
    );
  }

  const existingRaw = localStorage.getItem(LOCAL_POSTS_KEY);
  const existing = existingRaw
    ? (JSON.parse(existingRaw) as Post[])
    : await fetchStaticJson<Post[]>('./data/posts.json');
  const next = applyPatch(existing);
  safeLocalStorageSet(LOCAL_POSTS_KEY, JSON.stringify(next));
  return next;
}

export async function deletePostAdmin(
  postId: string,
  site: SiteSettings,
  session: AuthSession
): Promise<Post[]> {
  if (session.role !== 'admin') {
    throw new Error('Chỉ Admin mới có quyền xóa bài viết.');
  }

  const remove = (list: Post[]) => list.filter((p) => p.id !== postId);

  if (session.mode === 'github' && session.token) {
    return updateJsonFileWithRetry<Post[]>(
      repoConfigOf(site),
      session.token,
      'docs/data/posts.json',
      remove,
      `admin: delete post ${postId}`
    );
  }

  const existingRaw = localStorage.getItem(LOCAL_POSTS_KEY);
  const existing = existingRaw
    ? (JSON.parse(existingRaw) as Post[])
    : await fetchStaticJson<Post[]>('./data/posts.json');
  const next = remove(existing);
  safeLocalStorageSet(LOCAL_POSTS_KEY, JSON.stringify(next));
  return next;
}

export async function createTeacher(
  input: DraftTeacherInput,
  site: SiteSettings,
  session: AuthSession,
  onPreviewUrl?: (repoRelUrl: string, localPreviewUrl: string) => void
): Promise<TeacherProfile[]> {
  const photoUrl = input.photoFile
    ? await uploadPortraitImage(input.photoFile, 'teachers', site, session, onPreviewUrl)
    : './images/teacher-default.svg';

  const nextItem: TeacherProfile = {
    id: makeId('teacher'),
    name: input.name.trim(),
    subject: input.subject.trim(),
    roleLabel: input.roleLabel?.trim() || undefined,
    isHomeroom: Boolean(input.isHomeroom),
    quote: input.quote.trim(),
    photoUrl,
    createdAt: new Date().toISOString()
  };

  if (session.mode === 'github' && session.token) {
    return updateJsonFileWithRetry<TeacherProfile[]>(
      repoConfigOf(site),
      session.token,
      'docs/data/teachers.json',
      (list) => (nextItem.isHomeroom ? [nextItem, ...list] : [...list, nextItem]),
      `feat: add teacher ${nextItem.name}`
    );
  }

  const existingRaw = localStorage.getItem(LOCAL_TEACHERS_KEY);
  const existing = existingRaw
    ? (JSON.parse(existingRaw) as TeacherProfile[])
    : await fetchOptionalStaticArray<TeacherProfile>('./data/teachers.json');
  const next = nextItem.isHomeroom ? [nextItem, ...existing] : [...existing, nextItem];
  safeLocalStorageSet(LOCAL_TEACHERS_KEY, JSON.stringify(next));
  return next;
}

export async function updateTeacherAdmin(
  teacherId: string,
  patch: Partial<Omit<TeacherProfile, 'id' | 'createdAt'>>,
  site: SiteSettings,
  session: AuthSession,
  photoFile?: File,
  onPreviewUrl?: (repoRelUrl: string, localPreviewUrl: string) => void
): Promise<TeacherProfile[]> {
  if (session.role !== 'admin') {
    throw new Error('Chỉ Admin mới có quyền chỉnh sửa hồ sơ giáo viên.');
  }

  const uploadedPhoto = photoFile
    ? await uploadPortraitImage(photoFile, 'teachers', site, session, onPreviewUrl)
    : undefined;

  const apply = (list: TeacherProfile[]) =>
    list.map((t) =>
      t.id === teacherId
        ? { ...t, ...patch, photoUrl: uploadedPhoto ?? patch.photoUrl ?? t.photoUrl }
        : t
    );

  if (session.mode === 'github' && session.token) {
    return updateJsonFileWithRetry<TeacherProfile[]>(
      repoConfigOf(site),
      session.token,
      'docs/data/teachers.json',
      apply,
      `admin: update teacher ${teacherId}`
    );
  }

  const existingRaw = localStorage.getItem(LOCAL_TEACHERS_KEY);
  const existing = existingRaw
    ? (JSON.parse(existingRaw) as TeacherProfile[])
    : await fetchOptionalStaticArray<TeacherProfile>('./data/teachers.json');
  const next = apply(existing);
  safeLocalStorageSet(LOCAL_TEACHERS_KEY, JSON.stringify(next));
  return next;
}

export async function deleteTeacherAdmin(
  teacherId: string,
  site: SiteSettings,
  session: AuthSession
): Promise<TeacherProfile[]> {
  if (session.role !== 'admin') {
    throw new Error('Chỉ Admin mới có quyền xóa hồ sơ giáo viên.');
  }

  const remove = (list: TeacherProfile[]) => list.filter((t) => t.id !== teacherId);

  if (session.mode === 'github' && session.token) {
    return updateJsonFileWithRetry<TeacherProfile[]>(
      repoConfigOf(site),
      session.token,
      'docs/data/teachers.json',
      remove,
      `admin: delete teacher ${teacherId}`
    );
  }

  const existingRaw = localStorage.getItem(LOCAL_TEACHERS_KEY);
  const existing = existingRaw
    ? (JSON.parse(existingRaw) as TeacherProfile[])
    : await fetchOptionalStaticArray<TeacherProfile>('./data/teachers.json');
  const next = remove(existing);
  safeLocalStorageSet(LOCAL_TEACHERS_KEY, JSON.stringify(next));
  return next;
}

export async function createMember(
  input: DraftMemberInput,
  site: SiteSettings,
  session: AuthSession,
  onPreviewUrl?: (repoRelUrl: string, localPreviewUrl: string) => void
): Promise<MemberProfile[]> {
  const photoUrl = input.photoFile
    ? await uploadPortraitImage(input.photoFile, 'members', site, session, onPreviewUrl)
    : './images/member-default.svg';

  const nextItem: MemberProfile = {
    id: makeId('member'),
    orderNumber: Math.max(1, Math.round(input.orderNumber || 1)),
    name: input.name.trim(),
    nickname: input.nickname?.trim() || undefined,
    roleLabel: input.roleLabel?.trim() || undefined,
    quote: input.quote.trim(),
    photoUrl,
    createdAt: new Date().toISOString()
  };

  const sortMembers = (list: MemberProfile[]) =>
    [...list].sort((a, b) => a.orderNumber - b.orderNumber || a.name.localeCompare(b.name, 'vi'));

  if (session.mode === 'github' && session.token) {
    return updateJsonFileWithRetry<MemberProfile[]>(
      repoConfigOf(site),
      session.token,
      'docs/data/members.json',
      (list) => sortMembers([...list, nextItem]),
      `feat: add member ${nextItem.name}`
    );
  }

  const existingRaw = localStorage.getItem(LOCAL_MEMBERS_KEY);
  const existing = existingRaw
    ? (JSON.parse(existingRaw) as MemberProfile[])
    : await fetchOptionalStaticArray<MemberProfile>('./data/members.json');
  const next = sortMembers([...existing, nextItem]);
  safeLocalStorageSet(LOCAL_MEMBERS_KEY, JSON.stringify(next));
  return next;
}

export async function updateMemberAdmin(
  memberId: string,
  patch: Partial<Omit<MemberProfile, 'id' | 'createdAt'>>,
  site: SiteSettings,
  session: AuthSession,
  photoFile?: File,
  onPreviewUrl?: (repoRelUrl: string, localPreviewUrl: string) => void
): Promise<MemberProfile[]> {
  if (session.role !== 'admin') {
    throw new Error('Chỉ Admin mới có quyền chỉnh sửa hồ sơ thành viên.');
  }

  const uploadedPhoto = photoFile
    ? await uploadPortraitImage(photoFile, 'members', site, session, onPreviewUrl)
    : undefined;

  const sortMembers = (list: MemberProfile[]) =>
    [...list].sort((a, b) => a.orderNumber - b.orderNumber || a.name.localeCompare(b.name, 'vi'));

  const apply = (list: MemberProfile[]) =>
    sortMembers(
      list.map((m) =>
        m.id === memberId
          ? { ...m, ...patch, photoUrl: uploadedPhoto ?? patch.photoUrl ?? m.photoUrl }
          : m
      )
    );

  if (session.mode === 'github' && session.token) {
    return updateJsonFileWithRetry<MemberProfile[]>(
      repoConfigOf(site),
      session.token,
      'docs/data/members.json',
      apply,
      `admin: update member ${memberId}`
    );
  }

  const existingRaw = localStorage.getItem(LOCAL_MEMBERS_KEY);
  const existing = existingRaw
    ? (JSON.parse(existingRaw) as MemberProfile[])
    : await fetchOptionalStaticArray<MemberProfile>('./data/members.json');
  const next = apply(existing);
  safeLocalStorageSet(LOCAL_MEMBERS_KEY, JSON.stringify(next));
  return next;
}

export async function deleteMemberAdmin(
  memberId: string,
  site: SiteSettings,
  session: AuthSession
): Promise<MemberProfile[]> {
  if (session.role !== 'admin') {
    throw new Error('Chỉ Admin mới có quyền xóa hồ sơ thành viên.');
  }

  const remove = (list: MemberProfile[]) => list.filter((m) => m.id !== memberId);

  if (session.mode === 'github' && session.token) {
    return updateJsonFileWithRetry<MemberProfile[]>(
      repoConfigOf(site),
      session.token,
      'docs/data/members.json',
      remove,
      `admin: delete member ${memberId}`
    );
  }

  const existingRaw = localStorage.getItem(LOCAL_MEMBERS_KEY);
  const existing = existingRaw
    ? (JSON.parse(existingRaw) as MemberProfile[])
    : await fetchOptionalStaticArray<MemberProfile>('./data/members.json');
  const next = remove(existing);
  safeLocalStorageSet(LOCAL_MEMBERS_KEY, JSON.stringify(next));
  return next;
}

export async function updateSiteSettingsAdmin(
  patch: Partial<
    Pick<
      SiteSettings,
      'heroImage' | 'heroCaption' | 'adminPasscodeHash' | 'editorVault' | 'adminVault'
    >
  >,
  site: SiteSettings,
  session: AuthSession,
  heroFile?: File,
  onPreviewUrl?: (repoRelUrl: string, localPreviewUrl: string) => void
): Promise<SiteSettings> {
  if (session.role !== 'admin') {
    throw new Error('Chỉ Admin mới có quyền thay đổi cài đặt trang.');
  }

  let uploadedHeroUrl: string | undefined;

  if (heroFile) {
    const compressed = await compressImageFile(heroFile, 1800, 0.85);
    const heroId = makeId('hero');
    if (session.mode === 'github' && session.token) {
      const relPath = `uploads/hero/${heroId}.${compressed.ext}`;
      const base64 = await blobToBase64(compressed.blob);
      await uploadBinaryFile(
        repoConfigOf(site),
        session.token,
        `docs/${relPath}`,
        base64,
        `admin: upload hero cover ${heroId}`
      );
      uploadedHeroUrl = `./${relPath}`;
      onPreviewUrl?.(uploadedHeroUrl, await makePreviewUrl(compressed.blob));
    } else {
      uploadedHeroUrl = await blobToDataUrl(compressed.blob);
    }
  }

  const applyPatch = (cur: SiteSettings): SiteSettings => ({
    ...cur,
    ...patch,
    heroImage: uploadedHeroUrl ?? patch.heroImage ?? cur.heroImage
  });

  if (session.mode === 'github' && session.token) {
    return updateJsonFileWithRetry<SiteSettings>(
      repoConfigOf(site),
      session.token,
      'docs/data/site.json',
      applyPatch,
      'admin: update site settings'
    );
  }

  const next = applyPatch(site);
  safeLocalStorageSet(LOCAL_SITE_KEY, JSON.stringify(next));
  return next;
}

export async function setupQuickAccessVaults(
  site: SiteSettings,
  token: string,
  editorPasscode: string,
  adminPasscode: string
): Promise<{ site: SiteSettings; session: AuthSession }> {
  const cleanEditor = editorPasscode.trim();
  const cleanAdmin = adminPasscode.trim();
  if (cleanEditor.length < 6 || cleanAdmin.length < 6) {
    throw new Error('Mã Biên tập viên và Mã Admin cần ít nhất 6 ký tự.');
  }
  if (cleanEditor === cleanAdmin) {
    throw new Error('Mã Biên tập viên và Mã Admin phải khác nhau.');
  }

  const cfg = repoConfigOf(site);
  const check = await verifyRepoToken(cfg, token);
  if (!check.ok) {
    throw new Error(check.error || 'Token GitHub không hợp lệ.');
  }

  const [editorVault, adminVault, adminPasscodeHash] = await Promise.all([
    encryptSecretWithPasscode(token.trim(), cleanEditor),
    encryptSecretWithPasscode(token.trim(), cleanAdmin),
    sha256Hex(cleanAdmin)
  ]);

  const updatedSite = await updateJsonFileWithRetry<SiteSettings>(
    cfg,
    token.trim(),
    'docs/data/site.json',
    (cur) => ({
      ...cur,
      editorVault,
      adminVault,
      adminPasscodeHash
    }),
    'admin: configure quick-access encrypted passcodes'
  );

  return {
    site: updatedSite,
    session: {
      role: 'admin',
      mode: 'github',
      token: token.trim(),
      githubLogin: check.login
    }
  };
}

export function clearLocalPreviewData(): void {
  localStorage.removeItem(LOCAL_POSTS_KEY);
  localStorage.removeItem(LOCAL_SITE_KEY);
  localStorage.removeItem(LOCAL_TEACHERS_KEY);
  localStorage.removeItem(LOCAL_MEMBERS_KEY);
}
