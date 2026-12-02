import { motion } from 'framer-motion';
import type { PageSection } from '../types/zine';

interface SectionNavProps {
  activeSection: PageSection;
  counts: {
    teachers: number;
    members: number;
    10: number;
    11: number;
    12: number;
  };
  onSelectSection: (section: PageSection) => void;
}

const ITEMS: Array<{ id: PageSection; label: string; countKey?: keyof SectionNavProps['counts'] }> = [
  { id: 'home', label: 'Trang chủ' },
  { id: 'teachers', label: 'Giáo viên', countKey: 'teachers' },
  { id: 'members', label: 'Thành viên', countKey: 'members' },
  { id: 'grade10', label: 'Lớp 10', countKey: 10 },
  { id: 'grade11', label: 'Lớp 11', countKey: 11 },
  { id: 'grade12', label: 'Lớp 12', countKey: 12 }
];

export function SectionNav({ activeSection, counts, onSelectSection }: SectionNavProps) {
  return (
    <nav className="section-nav-wrap" aria-label="Điều hướng chính">
      <div className="section-tabs" role="tablist" aria-label="Các mục của ấn phẩm">
        {ITEMS.map((item) => {
          const isSelected = activeSection === item.id;
          const count = item.countKey !== undefined ? counts[item.countKey] : null;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              className="section-tab-btn"
              onClick={() => onSelectSection(item.id)}
            >
              {isSelected && (
                <motion.span
                  layoutId="active-section-pill"
                  className="section-tab-pill"
                  transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                />
              )}
              <span className="section-tab-label">{item.label}</span>
              {count !== null && <span className="section-tab-count">{count}</span>}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
