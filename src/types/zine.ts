export type Grade = 10 | 11 | 12;

export type PageSection =
  | 'home'
  | 'teachers'
  | 'members'
  | 'grade10'
  | 'grade11'
  | 'grade12';

export type PostTag =
  | 'Ảnh lớp'
  | 'Sự kiện'
  | 'Điểm đồ'
  | 'Nghịch phá'
  | 'Kỷ niệm';

export type MediaType = 'image' | 'video';

export interface MediaItem {
  id: string;
  type: MediaType;
  url: string;
  alt?: string;
  durationSec?: number;
}

export interface Post {
  id: string;
  grade: Grade;
  title?: string;
  authorName?: string;
  momentLabel?: string;
  tag: PostTag;
  body: string;
  isSpoiler: boolean;
  createdAt: string;
  hidden?: boolean;
  media: MediaItem[];
}

export interface TeacherProfile {
  id: string;
  name: string;
  subject: string;
  roleLabel?: string;
  isHomeroom?: boolean;
  quote: string;
  photoUrl?: string;
  createdAt: string;
  hidden?: boolean;
}

export interface MemberProfile {
  id: string;
  orderNumber: number;
  name: string;
  nickname?: string;
  roleLabel?: string;
  quote: string;
  photoUrl?: string;
  createdAt: string;
  hidden?: boolean;
}

export interface EncryptedVault {
  salt: string;
  iv: string;
  ciphertext: string;
  iterations: number;
}

export interface SiteSettings {
  title: string;
  subtitle: string;
  cohort: string;
  heroImage: string;
  heroCaption: string;
  repoOwner: string;
  repoName: string;
  repoBranch: string;
  adminPasscodeHash: string;
  editorVault?: EncryptedVault;
  adminVault?: EncryptedVault;
}

export type AuthRole = 'public' | 'editor' | 'admin';

export type StorageMode = 'github' | 'local';

export interface AuthSession {
  role: Exclude<AuthRole, 'public'>;
  mode: StorageMode;
  token?: string;
  githubLogin?: string;
}

export interface DraftPostInput {
  grade: Grade;
  title?: string;
  authorName?: string;
  momentLabel?: string;
  tag: PostTag;
  body: string;
  isSpoiler: boolean;
  files: File[];
}

export interface DraftTeacherInput {
  name: string;
  subject: string;
  roleLabel?: string;
  isHomeroom?: boolean;
  quote: string;
  photoFile?: File;
}

export interface DraftMemberInput {
  orderNumber: number;
  name: string;
  nickname?: string;
  roleLabel?: string;
  quote: string;
  photoFile?: File;
}
