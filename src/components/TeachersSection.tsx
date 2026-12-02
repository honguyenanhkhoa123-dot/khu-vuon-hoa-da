import { motion } from 'framer-motion';
import type { AuthRole, TeacherProfile } from '../types/zine';

interface TeachersSectionProps {
  teachers: TeacherProfile[];
  role: AuthRole;
  onManageTeacher?: (teacher: TeacherProfile) => void;
}

export function TeachersSection({
  teachers,
  role,
  onManageTeacher
}: TeachersSectionProps) {
  const homeroom = teachers.filter((t) => t.isHomeroom);
  const others = teachers.filter((t) => !t.isHomeroom);

  return (
    <section className="section-block" aria-label="Trang Giáo viên">
      <header className="section-intro">
        <p className="block-kicker">CHƯƠNG 01 / TRI ÂN THẦY CÔ</p>
        <h2>Trang Giáo viên</h2>
        <p>
          Lưu giữ chân dung, những câu nói thương hiệu và lời cảm ơn gửi tới giáo viên chủ nhiệm
          cùng các thầy cô đã đồng hành với tập thể 12 Chuyên Hóa.
        </p>
      </header>

      {teachers.length === 0 ? (
        <div className="empty-grade-card">
          <p className="empty-eyebrow">TRANG GIÁO VIÊN</p>
          <h3>Hồ sơ thầy cô đang được biên tập thêm</h3>
          <p>Những tấm ảnh chân dung và lời tri ân đầu tiên sẽ sớm xuất hiện tại đây.</p>
        </div>
      ) : (
        <>
          {homeroom.length > 0 && (
            <div className="homeroom-stack">
              {homeroom.map((teacher, idx) => (
                <motion.article
                  key={teacher.id}
                  className={`teacher-feature-card ${teacher.hidden ? 'hidden-preview' : ''}`}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.48, delay: idx * 0.06, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div className="teacher-portrait-wrap">
                    <span className="washi-tape" aria-hidden="true" />
                    <div className="teacher-portrait">
                      <img
                        src={teacher.photoUrl || './images/teacher-default.svg'}
                        alt={teacher.name}
                        loading="lazy"
                      />
                    </div>
                  </div>
                  <div className="teacher-copy">
                    <div className="teacher-meta-row">
                      <span className="post-tag-badge" data-tag="Sự kiện">
                        {teacher.roleLabel || 'Giáo viên chủ nhiệm'}
                      </span>
                      <span className="teacher-subject">{teacher.subject}</span>
                      {teacher.hidden && role === 'admin' && (
                        <span className="post-tag-badge" data-tag="Nghịch phá">
                          ĐANG ẨN
                        </span>
                      )}
                      {role === 'admin' && onManageTeacher && (
                        <button
                          type="button"
                          className="btn-danger-mini"
                          onClick={() => onManageTeacher(teacher)}
                        >
                          Quản lý
                        </button>
                      )}
                    </div>
                    <h3>{teacher.name}</h3>
                    <blockquote className="editorial-quote">“{teacher.quote}”</blockquote>
                  </div>
                </motion.article>
              ))}
            </div>
          )}

          {others.length > 0 && (
            <div className="teacher-grid">
              {others.map((teacher, idx) => (
                <motion.article
                  key={teacher.id}
                  className={`teacher-card ${teacher.hidden ? 'hidden-preview' : ''}`}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.44, delay: idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div className="teacher-card-photo">
                    <img
                      src={teacher.photoUrl || './images/teacher-default.svg'}
                      alt={teacher.name}
                      loading="lazy"
                    />
                  </div>
                  <div className="teacher-card-body">
                    <div className="teacher-meta-row">
                      <span className="teacher-subject">{teacher.subject}</span>
                      {teacher.hidden && role === 'admin' && (
                        <span className="post-tag-badge" data-tag="Nghịch phá">
                          ĐANG ẨN
                        </span>
                      )}
                      {role === 'admin' && onManageTeacher && (
                        <button
                          type="button"
                          className="btn-danger-mini"
                          onClick={() => onManageTeacher(teacher)}
                        >
                          Quản lý
                        </button>
                      )}
                    </div>
                    <h3>{teacher.name}</h3>
                    {teacher.roleLabel && <p className="teacher-role">{teacher.roleLabel}</p>}
                    <blockquote className="editorial-quote small">“{teacher.quote}”</blockquote>
                  </div>
                </motion.article>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
