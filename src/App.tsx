import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import type {
  AuthRole,
  AuthSession,
  DraftMemberInput,
  DraftPostInput,
  DraftTeacherInput,
  Grade,
  MediaItem,
  MemberProfile,
  PageSection,
  Post,
  SiteSettings,
  TeacherProfile
} from './types/zine';
import {
  clearLocalPreviewData,
  createMember,
  createPost,
  createTeacher,
  deleteMemberAdmin,
  deletePostAdmin,
  deleteTeacherAdmin,
  loadInitialData,
  updateMemberAdmin,
  updatePostAdmin,
  updateSiteSettingsAdmin,
  updateTeacherAdmin
} from './lib/store';
import { GitHubAuthError } from './lib/githubApi';
import { Masthead } from './components/Masthead';
import { SectionNav } from './components/SectionNav';
import { HomeSection } from './components/HomeSection';
import { TeachersSection } from './components/TeachersSection';
import { MembersSection } from './components/MembersSection';
import { type TagFilter } from './components/GradeTabs';
import { PostCard } from './components/PostCard';
import { LightboxModal } from './components/LightboxModal';
import { SecretPortal } from './components/SecretPortal';
import { QuickUnlockModal } from './components/QuickUnlockModal';
import { PostComposerModal } from './components/PostComposerModal';
import { AdminSettingsModal } from './components/AdminSettingsModal';
import { ProfileFormModal, type ProfileModalTarget } from './components/ProfileFormModal';

const SESSION_KEY = 'kvhd_editorial_session_v1';
const SECRET_HASH = '#/cong-bien-tap';

const TAG_FILTERS: Array<{ value: TagFilter; label: string }> = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'Ảnh lớp', label: 'Ảnh lớp' },
  { value: 'Sự kiện', label: 'Sự kiện' },
  { value: 'Điểm đồ', label: 'Điểm đồ' },
  { value: 'Nghịch phá', label: 'Nghịch phá' },
  { value: 'Kỷ niệm', label: 'Kỷ niệm' }
];

function sectionToGrade(section: PageSection): Grade | null {
  if (section === 'grade10') return 10;
  if (section === 'grade11') return 11;
  if (section === 'grade12') return 12;
  return null;
}

function gradeToSection(grade: Grade): PageSection {
  if (grade === 10) return 'grade10';
  if (grade === 11) return 'grade11';
  return 'grade12';
}

function readStoredSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY) ?? sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  } catch {
    return null;
  }
}

export function App() {
  const [hash, setHash] = useState(() => window.location.hash);
  const [session, setSession] = useState<AuthSession | null>(() => readStoredSession());
  const [site, setSite] = useState<SiteSettings | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [teachers, setTeachers] = useState<TeacherProfile[]>([]);
  const [members, setMembers] = useState<MemberProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<PageSection>('home');
  const [activeTag, setActiveTag] = useState<TagFilter>('ALL');

  const [lightbox, setLightbox] = useState<{
    media: MediaItem[];
    index: number;
    caption: string;
  } | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [quickUnlockOpen, setQuickUnlockOpen] = useState(false);
  const [profileModal, setProfileModal] = useState<ProfileModalTarget | null>(null);
  const [adminModal, setAdminModal] = useState<{ open: boolean; post: Post | null }>({
    open: false,
    post: null
  });
  const [banner, setBanner] = useState<string | null>(null);
  const [mediaPreviews, setMediaPreviews] = useState<Record<string, string>>({});
  const previewsRef = useRef<Record<string, string>>({});
  previewsRef.current = mediaPreviews;

  useEffect(() => {
    return () => {
      for (const url of Object.values(previewsRef.current)) {
        if (url.startsWith('blob:') && typeof URL.revokeObjectURL === 'function') {
          URL.revokeObjectURL(url);
        }
      }
    };
  }, []);

  useEffect(() => {
    function onHashChange() {
      setHash(window.location.hash);
    }
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickUnlockOpen(true);
      }
    }
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    loadInitialData(session)
      .then((res) => {
        if (!active) return;
        setSite(res.site);
        setPosts(res.posts);
        setTeachers(res.teachers);
        setMembers(res.members);
        if (res.authExpired) {
          localStorage.removeItem(SESSION_KEY);
          sessionStorage.removeItem(SESSION_KEY);
          setSession(null);
        }
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Không tải được dữ liệu ấn phẩm.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [session]);

  const role: AuthRole = session?.role ?? 'public';

  const resolvedSite = useMemo<SiteSettings | null>(() => {
    if (!site) return null;
    const previewHero = mediaPreviews[site.heroImage];
    return previewHero ? { ...site, heroImage: previewHero } : site;
  }, [site, mediaPreviews]);

  const visiblePosts = useMemo(() => {
    const base = role === 'admin' ? posts : posts.filter((p) => !p.hidden);
    if (Object.keys(mediaPreviews).length === 0) return base;
    return base.map((p) => ({
      ...p,
      media: p.media.map((m) => ({
        ...m,
        url: mediaPreviews[m.url] ?? m.url
      }))
    }));
  }, [posts, role, mediaPreviews]);

  const visibleTeachers = useMemo(() => {
    const base = role === 'admin' ? teachers : teachers.filter((t) => !t.hidden);
    if (Object.keys(mediaPreviews).length === 0) return base;
    return base.map((t) => ({
      ...t,
      photoUrl: t.photoUrl ? (mediaPreviews[t.photoUrl] ?? t.photoUrl) : t.photoUrl
    }));
  }, [teachers, role, mediaPreviews]);

  const visibleMembers = useMemo(() => {
    const base = role === 'admin' ? members : members.filter((m) => !m.hidden);
    if (Object.keys(mediaPreviews).length === 0) return base;
    return base.map((m) => ({
      ...m,
      photoUrl: m.photoUrl ? (mediaPreviews[m.photoUrl] ?? m.photoUrl) : m.photoUrl
    }));
  }, [members, role, mediaPreviews]);

  const sectionCounts = useMemo(() => {
    const counts = {
      teachers: visibleTeachers.length,
      members: visibleMembers.length,
      10: 0,
      11: 0,
      12: 0
    };
    for (const p of visiblePosts) {
      counts[p.grade] += 1;
    }
    return counts;
  }, [visiblePosts, visibleTeachers.length, visibleMembers.length]);

  const recentPosts = useMemo(
    () =>
      [...visiblePosts]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 3),
    [visiblePosts]
  );

  const activeGrade = sectionToGrade(activeSection);

  const filteredGradePosts = useMemo(() => {
    if (!activeGrade) return [];
    return visiblePosts.filter(
      (p) => p.grade === activeGrade && (activeTag === 'ALL' || p.tag === activeTag)
    );
  }, [visiblePosts, activeGrade, activeTag]);

  const nextMemberOrder = useMemo(() => {
    if (members.length === 0) return 1;
    return Math.max(...members.map((m) => m.orderNumber)) + 1;
  }, [members]);

  function saveSession(next: AuthSession | null, remember = true) {
    setSession(next);
    if (next) {
      const serialized = JSON.stringify(next);
      if (remember) {
        try {
          localStorage.setItem(SESSION_KEY, serialized);
        } catch {
          sessionStorage.setItem(SESSION_KEY, serialized);
        }
        sessionStorage.removeItem(SESSION_KEY);
      } else {
        sessionStorage.setItem(SESSION_KEY, serialized);
        localStorage.removeItem(SESSION_KEY);
      }
      window.location.hash = '';
      setHash('');
    } else {
      localStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(SESSION_KEY);
      setBanner(null);
    }
  }

  function showNotice(msg: string) {
    setBanner(msg);
  }

  function registerPreview(relUrl: string, localUrl: string) {
    setMediaPreviews((prev) => ({ ...prev, [relUrl]: localUrl }));
  }

  function handleMutationError(err: unknown): never {
    if (err instanceof GitHubAuthError) {
      saveSession(null);
    }
    throw err;
  }

  async function handleCreatePost(input: DraftPostInput, onProgress: (pct: number) => void) {
    if (!site || !session) return;
    try {
      const updated = await createPost(input, site, session, onProgress, registerPreview);
      setPosts(updated);
      setActiveSection(gradeToSection(input.grade));
      setActiveTag('ALL');
      showNotice(
        session.mode === 'github'
          ? 'Đã đăng bài lên GitHub — trang công khai sẽ tự cập nhật sau khoảng 30 giây.'
          : 'Đã đăng bài trong chế độ thử cục bộ trên máy này.'
      );
    } catch (err) {
      handleMutationError(err);
    }
  }

  async function handleUpdatePost(
    postId: string,
    patch: Partial<Pick<Post, 'grade' | 'tag' | 'hidden' | 'media' | 'isSpoiler'>>
  ) {
    if (!site || !session) return;
    try {
      const updated = await updatePostAdmin(postId, patch, site, session);
      setPosts(updated);
      showNotice(
        session.mode === 'github'
          ? 'Đã cập nhật bài viết lên GitHub.'
          : 'Đã cập nhật bài viết cục bộ.'
      );
    } catch (err) {
      handleMutationError(err);
    }
  }

  async function handleDeletePost(postId: string) {
    if (!site || !session) return;
    try {
      const updated = await deletePostAdmin(postId, site, session);
      setPosts(updated);
      showNotice(
        session.mode === 'github'
          ? 'Đã xóa bài viết khỏi kho GitHub.'
          : 'Đã xóa bài viết cục bộ.'
      );
    } catch (err) {
      handleMutationError(err);
    }
  }

  async function handleCreateTeacher(input: DraftTeacherInput) {
    if (!site || !session) return;
    try {
      const updated = await createTeacher(input, site, session, registerPreview);
      setTeachers(updated);
      setActiveSection('teachers');
      showNotice(
        session.mode === 'github'
          ? 'Đã thêm hồ sơ giáo viên lên GitHub.'
          : 'Đã thêm hồ sơ giáo viên cục bộ.'
      );
    } catch (err) {
      handleMutationError(err);
    }
  }

  async function handleUpdateTeacher(
    id: string,
    patch: Partial<Omit<TeacherProfile, 'id' | 'createdAt'>>,
    photoFile?: File
  ) {
    if (!site || !session) return;
    try {
      const updated = await updateTeacherAdmin(id, patch, site, session, photoFile, registerPreview);
      setTeachers(updated);
      showNotice(
        session.mode === 'github'
          ? 'Đã cập nhật hồ sơ giáo viên lên GitHub.'
          : 'Đã cập nhật hồ sơ giáo viên cục bộ.'
      );
    } catch (err) {
      handleMutationError(err);
    }
  }

  async function handleDeleteTeacher(id: string) {
    if (!site || !session) return;
    try {
      const updated = await deleteTeacherAdmin(id, site, session);
      setTeachers(updated);
      showNotice(
        session.mode === 'github'
          ? 'Đã xóa hồ sơ giáo viên khỏi GitHub.'
          : 'Đã xóa hồ sơ giáo viên cục bộ.'
      );
    } catch (err) {
      handleMutationError(err);
    }
  }

  async function handleCreateMember(input: DraftMemberInput) {
    if (!site || !session) return;
    try {
      const updated = await createMember(input, site, session, registerPreview);
      setMembers(updated);
      setActiveSection('members');
      showNotice(
        session.mode === 'github'
          ? 'Đã thêm thành viên mới lên GitHub.'
          : 'Đã thêm thành viên mới cục bộ.'
      );
    } catch (err) {
      handleMutationError(err);
    }
  }

  async function handleUpdateMember(
    id: string,
    patch: Partial<Omit<MemberProfile, 'id' | 'createdAt'>>,
    photoFile?: File
  ) {
    if (!site || !session) return;
    try {
      const updated = await updateMemberAdmin(id, patch, site, session, photoFile, registerPreview);
      setMembers(updated);
      showNotice(
        session.mode === 'github'
          ? 'Đã cập nhật hồ sơ thành viên lên GitHub.'
          : 'Đã cập nhật hồ sơ thành viên cục bộ.'
      );
    } catch (err) {
      handleMutationError(err);
    }
  }

  async function handleDeleteMember(id: string) {
    if (!site || !session) return;
    try {
      const updated = await deleteMemberAdmin(id, site, session);
      setMembers(updated);
      showNotice(
        session.mode === 'github'
          ? 'Đã xóa hồ sơ thành viên khỏi GitHub.'
          : 'Đã xóa hồ sơ thành viên cục bộ.'
      );
    } catch (err) {
      handleMutationError(err);
    }
  }

  async function handleUpdateSite(
    patch: Partial<
      Pick<
        SiteSettings,
        'heroImage' | 'heroCaption' | 'adminPasscodeHash' | 'editorVault' | 'adminVault'
      >
    >,
    heroFile?: File
  ) {
    if (!site || !session) return;
    try {
      const updated = await updateSiteSettingsAdmin(patch, site, session, heroFile, registerPreview);
      setSite(updated);
      showNotice(
        session.mode === 'github'
          ? 'Đã lưu cài đặt trang lên GitHub.'
          : 'Đã lưu cài đặt trang cục bộ.'
      );
    } catch (err) {
      handleMutationError(err);
    }
  }

  if (loading && !site) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="zine-page">
          <p className="masthead-meta">Đang mở Khu vườn hóa đá...</p>
        </div>
      </MotionConfig>
    );
  }

  if (loadError || !site) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="zine-page">
          <div className="field-error">{loadError || 'Không tìm thấy dữ liệu trang.'}</div>
        </div>
      </MotionConfig>
    );
  }

  const isPortalRoute = hash.replace(/\/+$/, '') === SECRET_HASH;
  if (isPortalRoute) {
    return (
      <MotionConfig reducedMotion="user">
        <SecretPortal
          site={site}
          onAuthenticated={(nextSession) => saveSession(nextSession)}
          onBackToMagazine={() => {
            window.location.hash = '';
            setHash('');
          }}
        />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      {session && (
        <div className="editorial-bar">
          <div className="editorial-bar-inner">
            <div className="editorial-status">
              <span className="status-dot" aria-hidden="true" />
              <span>
                {role === 'admin' ? 'CHẾ ĐỘ ADMIN' : 'CHẾ ĐỘ BIÊN TẬP VIÊN'} ·{' '}
                {session.mode === 'github'
                  ? `ĐỒNG BỘ GITHUB${session.githubLogin ? ` (${session.githubLogin})` : ''}`
                  : 'THỬ CỤC BỘ'}
              </span>
            </div>
            <div className="editorial-actions">
              <button
                type="button"
                className="btn-accent"
                onClick={() => setComposerOpen(true)}
              >
                + Đăng bài
              </button>
              <button
                type="button"
                className="btn-ghost-dark"
                onClick={() => setProfileModal({ kind: 'teacher', editing: null })}
              >
                + Giáo viên
              </button>
              <button
                type="button"
                className="btn-ghost-dark"
                onClick={() => setProfileModal({ kind: 'member', editing: null })}
              >
                + Thành viên
              </button>
              {role === 'admin' && (
                <button
                  type="button"
                  className="btn-ghost-dark"
                  onClick={() => setAdminModal({ open: true, post: null })}
                >
                  Cài đặt trang
                </button>
              )}
              <button
                type="button"
                className="btn-ghost-dark"
                onClick={() => saveSession(null)}
              >
                Thoát
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="zine-page">
        <Masthead
          title={site.title}
          cohort={site.cohort}
          onSecretTrigger={() => setQuickUnlockOpen(true)}
        />

        <SectionNav
          activeSection={activeSection}
          counts={sectionCounts}
          onSelectSection={(next) => {
            setActiveSection(next);
            setActiveTag('ALL');
          }}
        />

        {banner && session && (
          <div className="field-notice" role="status">
            {banner}
          </div>
        )}

        <AnimatePresence mode="wait">
          {activeSection === 'home' && (
            <motion.div
              key="home"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              <HomeSection
                site={resolvedSite || site}
                role={role}
                counts={sectionCounts}
                recentPosts={recentPosts}
                onNavigate={(sec) => {
                  setActiveSection(sec);
                  setActiveTag('ALL');
                }}
                onOpenMedia={(media, index, caption) => setLightbox({ media, index, caption })}
                onManagePost={
                  role === 'admin'
                    ? (target) => setAdminModal({ open: true, post: target })
                    : undefined
                }
              />
            </motion.div>
          )}

          {activeSection === 'teachers' && (
            <motion.div
              key="teachers"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              <TeachersSection
                teachers={visibleTeachers}
                role={role}
                onManageTeacher={
                  role === 'admin'
                    ? (teacher) => setProfileModal({ kind: 'teacher', editing: teacher })
                    : undefined
                }
              />
            </motion.div>
          )}

          {activeSection === 'members' && (
            <motion.div
              key="members"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              <MembersSection
                members={visibleMembers}
                role={role}
                onManageMember={
                  role === 'admin'
                    ? (member) => setProfileModal({ kind: 'member', editing: member })
                    : undefined
                }
              />
            </motion.div>
          )}

          {activeGrade !== null && (
            <motion.section
              key={`grade-${activeGrade}-${activeTag}`}
              className="section-block"
              aria-label={`Dòng kỷ niệm Lớp ${activeGrade}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              <header className="section-intro">
                <p className="block-kicker">
                  CHƯƠNG LỚP {activeGrade} · {sectionCounts[activeGrade]} BÀI ĐĂNG
                </p>
                <h2>Trang Lớp {activeGrade}</h2>
              </header>

              <div className="filter-strip" style={{ marginBottom: '20px' }}>
                <div className="tag-chips" role="group" aria-label="Lọc theo chủ đề">
                  {TAG_FILTERS.map((tag) => (
                    <button
                      key={tag.value}
                      type="button"
                      className={`tag-chip ${activeTag === tag.value ? 'active' : ''}`}
                      onClick={() => setActiveTag(tag.value)}
                    >
                      {tag.label}
                    </button>
                  ))}
                </div>
                <span className="filter-note">CHẾ ĐỘ ĐỌC TẠP CHÍ</span>
              </div>

              <div className="feed-list">
                {filteredGradePosts.length === 0 ? (
                  <div className="empty-grade-card">
                    <p className="empty-eyebrow">CHƯƠNG LỚP {activeGrade}</p>
                    <h3>
                      {sectionCounts[activeGrade] === 0
                        ? `Ký ức Lớp ${activeGrade} đang được biên tập thêm`
                        : `Chưa có bài thuộc chủ đề “${activeTag}” ở Lớp ${activeGrade}`}
                    </h3>
                    <p>
                      {sectionCounts[activeGrade] === 0
                        ? `Những mảnh ghép đầu tiên của năm lớp ${activeGrade} sẽ sớm xuất hiện trên ${site.title}.`
                        : 'Chọn lại mục “Tất cả” để xem các bài viết khác của năm học này.'}
                    </p>
                  </div>
                ) : (
                  filteredGradePosts.map((post, idx) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      role={role}
                      index={idx}
                      onOpenMedia={(media, index, caption) =>
                        setLightbox({ media, index, caption })
                      }
                      onManagePost={
                        role === 'admin'
                          ? (target) => setAdminModal({ open: true, post: target })
                          : undefined
                      }
                    />
                  ))
                )}
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        <footer className="zine-footer">
          <span>{site.title} — 12 Chuyên Hóa</span>
          <span>Lưu giữ trọn vẹn ba năm cấp ba ({site.cohort})</span>
        </footer>
      </main>

      <AnimatePresence>
        {lightbox && (
          <LightboxModal
            media={lightbox.media}
            initialIndex={lightbox.index}
            caption={lightbox.caption}
            onClose={() => setLightbox(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {composerOpen && session && (
          <PostComposerModal
            defaultGrade={activeGrade ?? 12}
            onSubmit={handleCreatePost}
            onClose={() => setComposerOpen(false)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {profileModal && session && (
          <ProfileFormModal
            key={`${profileModal.kind}-${profileModal.editing?.id ?? 'new'}`}
            target={profileModal}
            role={role}
            nextMemberOrder={nextMemberOrder}
            onCreateTeacher={handleCreateTeacher}
            onUpdateTeacher={handleUpdateTeacher}
            onDeleteTeacher={handleDeleteTeacher}
            onCreateMember={handleCreateMember}
            onUpdateMember={handleUpdateMember}
            onDeleteMember={handleDeleteMember}
            onClose={() => setProfileModal(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {quickUnlockOpen && !session && (
          <QuickUnlockModal
            site={site}
            onUnlocked={(nextSession, remember, updatedSite) => {
              if (updatedSite) setSite(updatedSite);
              saveSession(nextSession, remember);
              setQuickUnlockOpen(false);
              if (updatedSite) {
                showNotice(
                  'Đã mã hóa & kích hoạt mã ngắn lên GitHub — từ sau chỉ cần chạm 5 lần và nhập 1 mật mã.'
                );
              }
            }}
            onClose={() => setQuickUnlockOpen(false)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {adminModal.open && session?.role === 'admin' && (
          <AdminSettingsModal
            key={adminModal.post?.id ?? 'site'}
            site={site}
            storageMode={session.mode}
            activeToken={session.token}
            editingPost={adminModal.post}
            onUpdatePost={handleUpdatePost}
            onDeletePost={handleDeletePost}
            onUpdateSite={handleUpdateSite}
            onResetLocal={() => {
              clearLocalPreviewData();
              loadInitialData(session).then((res) => {
                setSite(res.site);
                setPosts(res.posts);
                setTeachers(res.teachers);
                setMembers(res.members);
                showNotice('Đã khôi phục dữ liệu mẫu gốc.');
              });
            }}
            onClose={() => setAdminModal({ open: false, post: null })}
          />
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
