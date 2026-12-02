import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { AuthRole, MemberProfile } from '../types/zine';

interface MembersSectionProps {
  members: MemberProfile[];
  role: AuthRole;
  onManageMember?: (member: MemberProfile) => void;
}

function normalizeVietnamese(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

export function MembersSection({
  members,
  role,
  onManageMember
}: MembersSectionProps) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<MemberProfile | null>(null);

  useEffect(() => {
    if (!selected) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setSelected(null);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selected]);

  const filtered = useMemo(() => {
    const q = normalizeVietnamese(query);
    if (!q) return members;
    return members.filter((m) => {
      const hay = normalizeVietnamese(
        `${m.orderNumber} ${m.name} ${m.nickname || ''} ${m.roleLabel || ''} ${m.quote}`
      );
      return hay.includes(q);
    });
  }, [members, query]);

  return (
    <section className="section-block" aria-label="Trang Thành viên">
      <header className="section-intro-row">
        <div>
          <p className="block-kicker">CHƯƠNG 02 / NIÊN GIÁM LỚP — {members.length} THÀNH VIÊN</p>
          <h2>Trang Thành viên</h2>
          <p>
            Mỗi mảnh ghép của tập thể 12 Chuyên Hóa — bấm vào từng tấm Polaroid để đọc trọn vẹn câu
            trích dẫn.
          </p>
        </div>

        <div className="member-search-wrap">
          <input
            type="search"
            className="field-input"
            aria-label="Tìm thành viên theo tên hoặc biệt danh"
            placeholder="Tìm theo tên hoặc biệt danh..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </header>

      {members.length === 0 ? (
        <div className="empty-grade-card">
          <p className="empty-eyebrow">TRANG THÀNH VIÊN</p>
          <h3>Danh sách thành viên đang được hoàn thiện</h3>
          <p>Ảnh chân dung và hồ sơ từng bạn trong lớp sẽ sớm được bổ sung đầy đủ.</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-grade-card">
          <p className="empty-eyebrow">KẾT QUẢ TÌM KIẾM</p>
          <h3>Không tìm thấy thành viên khớp “{query}”</h3>
          <p>Thử tìm theo tên gọi hoặc biệt danh ngắn gọn hơn.</p>
        </div>
      ) : (
        <div className="member-grid">
          {filtered.map((member, idx) => {
            const tilt = idx % 2 === 0 ? -0.7 : 0.7;
            return (
              <motion.article
                key={member.id}
                className={`member-card ${member.hidden ? 'hidden-preview' : ''}`}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0, rotate: tilt }}
                whileHover={{ y: -4, rotate: 0 }}
                transition={{ duration: 0.36, delay: Math.min(idx * 0.04, 0.24), ease: [0.22, 1, 0.36, 1] }}
              >
                <button
                  type="button"
                  className="member-card-trigger"
                  aria-label={`Xem hồ sơ ${member.name}`}
                  onClick={() => setSelected(member)}
                >
                  <div className="member-photo">
                    <img
                      src={member.photoUrl || './images/member-default.svg'}
                      alt={member.name}
                      loading="lazy"
                    />
                    <span className="member-number">
                      NO. {String(member.orderNumber).padStart(2, '0')}
                    </span>
                  </div>
                  <div className="member-info">
                    <h3>{member.name}</h3>
                    {member.nickname && <span className="member-nick">{member.nickname}</span>}
                    {member.roleLabel && <span className="member-role">{member.roleLabel}</span>}
                    <p className="member-quote-preview">“{member.quote}”</p>
                  </div>
                </button>

                {role === 'admin' && onManageMember && (
                  <div className="member-admin-row">
                    {member.hidden && (
                      <span className="post-tag-badge" data-tag="Nghịch phá">
                        ĐANG ẨN
                      </span>
                    )}
                    <button
                      type="button"
                      className="btn-danger-mini"
                      onClick={(e) => {
                        e.stopPropagation();
                        onManageMember(member);
                      }}
                    >
                      Quản lý
                    </button>
                  </div>
                )}
              </motion.article>
            );
          })}
        </div>
      )}

      <AnimatePresence>
        {selected && (
          <motion.div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={`Hồ sơ ${selected.name}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setSelected(null);
            }}
          >
            <motion.div
              className="modal-card member-detail-modal"
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.96 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="member-detail-grid">
                <div className="member-detail-photo">
                  <img
                    src={selected.photoUrl || './images/member-default.svg'}
                    alt={selected.name}
                  />
                </div>
                <div>
                  <p className="portal-eyebrow">
                    THÀNH VIÊN · NO. {String(selected.orderNumber).padStart(2, '0')}
                  </p>
                  <h2 style={{ marginBottom: '4px' }}>{selected.name}</h2>
                  {selected.nickname && (
                    <p className="member-detail-nick">Biệt danh: {selected.nickname}</p>
                  )}
                  {selected.roleLabel && (
                    <span className="post-tag-badge" data-tag="Điểm đồ">
                      {selected.roleLabel}
                    </span>
                  )}
                  <blockquote className="editorial-quote" style={{ marginTop: '14px' }}>
                    “{selected.quote}”
                  </blockquote>
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setSelected(null)}
                >
                  Đóng
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
