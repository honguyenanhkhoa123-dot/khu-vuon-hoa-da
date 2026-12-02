import { useEffect, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import type {
  AuthRole,
  DraftMemberInput,
  DraftTeacherInput,
  MemberProfile,
  TeacherProfile
} from '../types/zine';
import { validateHeroImageFile } from '../lib/media';

export type ProfileModalTarget =
  | { kind: 'teacher'; editing: TeacherProfile | null }
  | { kind: 'member'; editing: MemberProfile | null };

interface ProfileFormModalProps {
  target: ProfileModalTarget;
  role: AuthRole;
  nextMemberOrder: number;
  onCreateTeacher: (input: DraftTeacherInput) => Promise<void>;
  onUpdateTeacher: (
    id: string,
    patch: Partial<Omit<TeacherProfile, 'id' | 'createdAt'>>,
    photoFile?: File
  ) => Promise<void>;
  onDeleteTeacher: (id: string) => Promise<void>;
  onCreateMember: (input: DraftMemberInput) => Promise<void>;
  onUpdateMember: (
    id: string,
    patch: Partial<Omit<MemberProfile, 'id' | 'createdAt'>>,
    photoFile?: File
  ) => Promise<void>;
  onDeleteMember: (id: string) => Promise<void>;
  onClose: () => void;
}

export function ProfileFormModal({
  target,
  role,
  nextMemberOrder,
  onCreateTeacher,
  onUpdateTeacher,
  onDeleteTeacher,
  onCreateMember,
  onUpdateMember,
  onDeleteMember,
  onClose
}: ProfileFormModalProps) {
  const isTeacher = target.kind === 'teacher';
  const editingTeacher = isTeacher ? target.editing : null;
  const editingMember = !isTeacher ? target.editing : null;
  const isEditing = Boolean(target.editing);

  const [name, setName] = useState(editingTeacher?.name ?? editingMember?.name ?? '');
  const [subject, setSubject] = useState(editingTeacher?.subject ?? 'Hóa học');
  const [isHomeroom, setIsHomeroom] = useState(Boolean(editingTeacher?.isHomeroom));
  const [orderNumber, setOrderNumber] = useState(
    editingMember?.orderNumber ?? nextMemberOrder
  );
  const [nickname, setNickname] = useState(editingMember?.nickname ?? '');
  const [roleLabel, setRoleLabel] = useState(
    editingTeacher?.roleLabel ?? editingMember?.roleLabel ?? ''
  );
  const [quote, setQuote] = useState(editingTeacher?.quote ?? editingMember?.quote ?? '');
  const [hidden, setHidden] = useState(Boolean(target.editing?.hidden));
  const [photoFile, setPhotoFile] = useState<File | undefined>(undefined);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !busy) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy, onClose]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError('Vui lòng nhập họ tên.');
      return;
    }
    if (isTeacher && !subject.trim()) {
      setError('Vui lòng nhập môn giảng dạy.');
      return;
    }
    if (!quote.trim()) {
      setError('Vui lòng nhập một câu nói hoặc lời nhắn ngắn.');
      return;
    }

    setError(null);
    setBusy(true);
    try {
      if (isTeacher) {
        if (editingTeacher) {
          await onUpdateTeacher(
            editingTeacher.id,
            {
              name: name.trim(),
              subject: subject.trim(),
              roleLabel: roleLabel.trim() || undefined,
              isHomeroom,
              quote: quote.trim(),
              hidden
            },
            photoFile
          );
        } else {
          await onCreateTeacher({
            name,
            subject,
            roleLabel,
            isHomeroom,
            quote,
            photoFile
          });
        }
      } else {
        if (editingMember) {
          await onUpdateMember(
            editingMember.id,
            {
              orderNumber: Math.max(1, Number(orderNumber) || 1),
              name: name.trim(),
              nickname: nickname.trim() || undefined,
              roleLabel: roleLabel.trim() || undefined,
              quote: quote.trim(),
              hidden
            },
            photoFile
          );
        } else {
          await onCreateMember({
            orderNumber: Math.max(1, Number(orderNumber) || 1),
            name,
            nickname,
            roleLabel,
            quote,
            photoFile
          });
        }
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lưu hồ sơ thất bại.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!target.editing) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (editingTeacher) {
        await onDeleteTeacher(editingTeacher.id);
      } else if (editingMember) {
        await onDeleteMember(editingMember.id);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xóa hồ sơ thất bại.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={isTeacher ? 'Hồ sơ giáo viên' : 'Hồ sơ thành viên'}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <motion.form
        className="modal-card"
        onSubmit={handleSubmit}
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.97 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      >
        <h2>
          {isEditing
            ? isTeacher
              ? `Sửa hồ sơ ${editingTeacher?.name}`
              : `Sửa hồ sơ ${editingMember?.name}`
            : isTeacher
              ? 'Thêm Giáo viên mới'
              : 'Thêm Thành viên mới'}
        </h2>

        {error && (
          <div className="field-error" role="alert">
            {error}
          </div>
        )}

        <div className="field-grid">
          <div className="field-group" style={{ marginBottom: 0 }}>
            <label className="field-label" htmlFor="prof-name">
              Họ và tên
            </label>
            <input
              id="prof-name"
              type="text"
              className="field-input"
              placeholder={isTeacher ? 'Ví dụ: Cô Nguyễn Minh Anh' : 'Ví dụ: Trần Quang Minh'}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          {isTeacher ? (
            <div className="field-group" style={{ marginBottom: 0 }}>
              <label className="field-label" htmlFor="prof-subject">
                Môn giảng dạy
              </label>
              <input
                id="prof-subject"
                type="text"
                className="field-input"
                placeholder="Ví dụ: Hóa học"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </div>
          ) : (
            <div className="field-group" style={{ marginBottom: 0 }}>
              <label className="field-label" htmlFor="prof-order">
                Số thứ tự (STT)
              </label>
              <input
                id="prof-order"
                type="number"
                min={1}
                max={99}
                className="field-input"
                value={orderNumber}
                onChange={(e) => setOrderNumber(Number(e.target.value))}
              />
            </div>
          )}
        </div>

        <div className="field-grid">
          {!isTeacher && (
            <div className="field-group" style={{ marginBottom: 0 }}>
              <label className="field-label" htmlFor="prof-nick">
                Biệt danh (tùy chọn)
              </label>
              <input
                id="prof-nick"
                type="text"
                className="field-input"
                placeholder="Ví dụ: Minh bàn cuối"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
              />
            </div>
          )}

          <div className="field-group" style={{ marginBottom: 0 }}>
            <label className="field-label" htmlFor="prof-role">
              {isTeacher ? 'Vai trò (tùy chọn)' : 'Chức vụ / Đặc điểm (tùy chọn)'}
            </label>
            <input
              id="prof-role"
              type="text"
              className="field-input"
              placeholder={isTeacher ? 'Ví dụ: Giáo viên chủ nhiệm' : 'Ví dụ: Lớp trưởng / Trùm đề'}
              value={roleLabel}
              onChange={(e) => setRoleLabel(e.target.value)}
            />
          </div>
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="prof-quote">
            {isTeacher ? 'Câu nói quen thuộc / Lời tri ân' : 'Câu trích dẫn / Ghi chú kỷ niệm'}
          </label>
          <textarea
            id="prof-quote"
            className="field-textarea"
            style={{ minHeight: '80px' }}
            placeholder="Viết một câu ngắn đặc trưng..."
            value={quote}
            onChange={(e) => setQuote(e.target.value)}
          />
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="prof-photo">
            Ảnh chân dung (tùy chọn, JPG/PNG/WebP)
          </label>
          <input
            id="prof-photo"
            type="file"
            className="field-input"
            accept="image/jpeg,image/png,image/webp,image/avif"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const errMsg = validateHeroImageFile(f);
              if (errMsg) {
                setError(errMsg);
                setPhotoFile(undefined);
              } else {
                setError(null);
                setPhotoFile(f);
              }
            }}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {isTeacher && (
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem' }}>
              <input
                type="checkbox"
                checked={isHomeroom}
                onChange={(e) => setIsHomeroom(e.target.checked)}
              />
              <span>Ghim nổi bật ở mục Giáo viên chủ nhiệm (GVCN)</span>
            </label>
          )}
          {isEditing && role === 'admin' && (
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem' }}>
              <input
                type="checkbox"
                checked={hidden}
                onChange={(e) => setHidden(e.target.checked)}
              />
              <span>Ẩn hồ sơ này khỏi người xem công khai</span>
            </label>
          )}
        </div>

        <div className="modal-footer" style={{ justifyContent: isEditing ? 'space-between' : 'flex-end' }}>
          {isEditing && role === 'admin' && (
            <button
              type="button"
              className="btn-danger-mini"
              style={{ padding: '7px 12px', fontSize: '0.74rem' }}
              disabled={busy}
              onClick={handleDelete}
            >
              {confirmDelete ? 'Bấm lại để xác nhận xóa' : 'Xóa hồ sơ'}
            </button>
          )}
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="btn-ghost-light" disabled={busy} onClick={onClose}>
              Hủy
            </button>
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy ? 'Đang lưu...' : isEditing ? 'Lưu thay đổi' : 'Thêm vào trang'}
            </button>
          </div>
        </div>
      </motion.form>
    </motion.div>
  );
}
