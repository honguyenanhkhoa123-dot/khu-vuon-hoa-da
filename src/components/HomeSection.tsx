import { motion } from 'framer-motion';
import type { AuthRole, MediaItem, PageSection, Post, SiteSettings } from '../types/zine';
import { HeroCover } from './HeroCover';
import { PostCard } from './PostCard';

interface HomeSectionProps {
  site: SiteSettings;
  role: AuthRole;
  counts: {
    teachers: number;
    members: number;
    10: number;
    11: number;
    12: number;
  };
  recentPosts: Post[];
  onNavigate: (section: PageSection) => void;
  onOpenMedia: (media: MediaItem[], startIndex: number, caption: string) => void;
  onManagePost?: (post: Post) => void;
}

export function HomeSection({
  site,
  role,
  counts,
  recentPosts,
  onNavigate,
  onOpenMedia,
  onManagePost
}: HomeSectionProps) {
  const chapters: Array<{
    num: string;
    section: PageSection;
    title: string;
    desc: string;
    stat: string;
  }> = [
    {
      num: '01',
      section: 'teachers',
      title: 'Trang Giáo viên',
      desc: 'Chân dung, câu nói thương hiệu và lời tri ân gửi thầy cô chủ nhiệm, bộ môn.',
      stat: `${counts.teachers} THẦY CÔ`
    },
    {
      num: '02',
      section: 'members',
      title: 'Trang Thành viên',
      desc: 'Niên giám Polaroid của tập thể 12 Chuyên Hóa kèm biệt danh và câu trích dẫn.',
      stat: `${counts.members} THÀNH VIÊN`
    },
    {
      num: '03',
      section: 'grade10',
      title: 'Trang Lớp 10',
      desc: 'Những ngày đầu bỡ ngỡ bước vào chuyên Hóa và các mảnh ký ức đang được khôi phục.',
      stat: `${counts[10]} BÀI ĐĂNG`
    },
    {
      num: '04',
      section: 'grade11',
      title: 'Trang Lớp 11',
      desc: 'Hội trại, phong trào trường, những lần làm bài thực hành và kỷ niệm năm bản lề.',
      stat: `${counts[11]} BÀI ĐĂNG`
    },
    {
      num: '05',
      section: 'grade12',
      title: 'Trang Lớp 12',
      desc: 'Năm cuối cấp bùng nổ: ảnh kỷ yếu, cú lội ngược dòng điểm số và phi vụ nghịch phá.',
      stat: `${counts[12]} BÀI ĐĂNG`
    }
  ];

  return (
    <div className="home-wrap">
      <HeroCover site={site} />

      <section className="editorial-block" aria-label="Mục lục ấn phẩm">
        <div className="block-heading">
          <p className="block-kicker">MỤC LỤC ẤN PHẨM — 5 CHƯƠNG LƯU TRỮ</p>
          <h2>Chọn một chương để lật xem</h2>
        </div>

        <div className="chapter-grid">
          {chapters.map((ch, idx) => (
            <motion.button
              key={ch.section}
              type="button"
              className="chapter-card"
              onClick={() => onNavigate(ch.section)}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
              whileHover={{ y: -3 }}
            >
              <div className="chapter-top">
                <span className="chapter-num">{ch.num}</span>
                <span className="chapter-stat">{ch.stat}</span>
              </div>
              <h3>{ch.title}</h3>
              <p>{ch.desc}</p>
              <span className="chapter-go" aria-hidden="true">
                Mở chương
                <svg width="16" height="10" viewBox="0 0 16 10" fill="none">
                  <path
                    d="M1 5H14M10 1L14.5 5L10 9"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
            </motion.button>
          ))}
        </div>
      </section>

      {recentPosts.length > 0 && (
        <section className="editorial-block" aria-label="Khoảnh khắc mới cập nhật">
          <div className="block-heading-row">
            <div>
              <p className="block-kicker">CẬP NHẬT GẦN ĐÂY</p>
              <h2>Khoảnh khắc mới nhất</h2>
            </div>
            <button
              type="button"
              className="btn-ghost-light"
              onClick={() => onNavigate('grade12')}
            >
              Xem toàn bộ Lớp 12
            </button>
          </div>

          <div className="feed-list">
            {recentPosts.map((post, idx) => (
              <PostCard
                key={post.id}
                post={post}
                role={role}
                index={idx}
                onOpenMedia={onOpenMedia}
                onManagePost={onManagePost}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
