export interface GeneralSettings {
  siteTitle: string;
  metaDescription: string;
  metaKeywords: string;
  canonicalUrl: string;
  orgNameBn: string;
  orgBranchBn: string;
  collegeNameBn: string;
  collegeNameEn: string;
  establishedText: string;
  contactAddress: string;
  contactPhone: string;
  contactEmail: string;
  hideContactPhone?: boolean;
  hideCommitteePhone?: boolean;
  facebookUrl?: string;
  telegramUrl?: string;
  youtubeUrl?: string;
  showConstructionBar: boolean;
  constructionBarText: string;
  footerCopyright: string;
  collegeOfficialNoticeSource: string;
  activeTheme?: 'classic-green' | 'monogram-blue' | 'emerald-gold' | 'dark-mode';
}

export interface HeroSlide {
  id: string;
  imageUrl?: string;
  altText?: string;
  targetLink?: string;
  eyebrow?: string;
  title?: string;
  accentText?: string;
  desc?: string;
  foundedBadge?: string;
  btn1Text?: string;
  btn1Link?: string;
  btn2Text?: string;
  btn2Link?: string;
}

export interface NoticeAttachment {
  id: string;
  name: string;
  type: 'pdf' | 'image';
  url: string; // Base64 data URL or external URL
  size?: number; // bytes
}

export interface NoticeRoutineItem {
  sl: string;
  subject: string;
  date: string;
  time: string;
}

export interface CollegeNotice {
  id: string;
  title: string;
  date: string;
  category: string;
  fileName?: string;
  fileUrl?: string;
  content?: string;
  isImportant?: boolean;
  officialMemo?: string;
  routine?: NoticeRoutineItem[];
  attachments?: NoticeAttachment[];
}

export interface NewsItem {
  id: string;
  title: string;
  date: string;
  category: string;
  excerpt: string;
  content: string;
  imageUrl?: string;
  croppedImageUrl?: string;
  author?: string;
}

export interface LeaderInfo {
  name: string;
  designation: string;
  speech: string;
  extendedBio?: string;
  photoUrl: string;
}

export interface ProgramPoint {
  id: string;
  name: string;
  summary: string;
  details: string;
  iconType: 'dawah' | 'organization' | 'training' | 'education' | 'revolution';
}

export interface CommitteeMember {
  id: string;
  name: string;
  designation: string;
  department: string;
  session: string;
  phone?: string;
  email?: string;
  photoUrl?: string;
  isHidden?: boolean;
}

export interface CampusTabContent {
  id: string;
  tabKey: string;
  tabTitle: string;
  heading: string;
  body: string;
  points: string[];
}

export interface SupporterSubmission {
  id: string;
  submittedAt: string;
  nameBn: string;
  nameEn?: string;
  fatherName: string;
  motherName?: string;
  classOrYear: string;
  department: string;
  collegeRoll: string;
  session: string;
  phone: string;
  email?: string;
  bloodGroup: string;
  presentAddress: string;
  permanentAddress: string;
  hobbiesOrInterests?: string;
  status: 'নতুন' | 'যাচাইকৃত' | 'সদস্যভুক্ত';
}

export interface ScholarshipSubmission {
  id: string;
  submittedAt: string;
  applicantName: string;
  collegeRoll: string;
  department: string;
  gpa: string;
  phone: string;
  familyIncome: string;
  reason: string;
  status: 'বিবেচনাধীন' | 'অনুমোদিত' | 'বাতিল';
}

export interface ContactMessage {
  id: string;
  submittedAt: string;
  name: string;
  phone: string;
  email?: string;
  subject: string;
  message: string;
  isRead: boolean;
}

export interface MenuItem {
  id: string;
  label: string;
  linkType: 'page' | 'external';
  pageId?: string;
  externalUrl?: string;
  openInNewTab?: boolean;
  isVisible?: boolean;
}

export interface FooterLinkItem {
  id: string;
  label: string;
  linkType: 'page' | 'external';
  pageId?: string;
  externalUrl?: string;
  openInNewTab?: boolean;
  column: 'quick' | 'services'; // 'quick' = গুরুত্বপূর্ণ লিঙ্ক, 'services' = সদস্য সেবা ও পোর্টাল
  isVisible?: boolean;
}

export type FormFieldType =
  | 'text'
  | 'textarea'
  | 'radio'
  | 'checkbox'
  | 'select'
  | 'phone'
  | 'email'
  | 'number'
  | 'date'
  | 'photo_note';

export interface FormField {
  id: string;
  label: string;
  type: FormFieldType;
  required: boolean;
  placeholder?: string;
  helpText?: string;
  options?: string[];
  fieldPhotoUrl?: string;
}

export interface CustomForm {
  id: string;
  title: string;
  description: string;
  category?: string;
  coverPhotoUrl?: string;
  eventVideoUrl?: string;
  deadline?: string;
  status: 'active' | 'closed' | 'draft';
  submitButtonText?: string;
  successMessage?: string;
  fields: FormField[];
  createdAt: string;
}

export interface FormResponse {
  id: string;
  formId: string;
  formTitle: string;
  submittedAt: string;
  answers: Record<string, any>;
  status?: 'নতুন' | 'যাচাইকৃত' | 'অনুমোদিত' | 'বাতিল';
}

export interface InfinityFreeDbConfig {
  apiUrl: string; // e.g. '/api.php' or 'https://your-domain.com/api.php'
  dbHost: string; // e.g. 'sql300.infinityfree.com'
  dbName: string; // e.g. 'epiz_31234567_sgc'
  dbUser: string; // e.g. 'epiz_31234567'
  dbPass?: string;
  autoSync: boolean;
  enabled: boolean;
  lastSync?: string;
}

export interface SiteData {
  generalSettings: GeneralSettings;
  heroSlides: HeroSlide[];
  collegeNotices: CollegeNotice[];
  newsItems: NewsItem[];
  presidentInfo: LeaderInfo;
  aboutText: {
    heading: string;
    subheading: string;
    paragraph1: string;
    paragraph2: string;
    historyHtml: string;
  };
  missionSection: {
    title: string;
    description: string;
    programs: ProgramPoint[];
  };
  campusTabs: CampusTabContent[];
  committeeMembers: CommitteeMember[];
  hideCommitteeSection?: boolean;
  supporterSubmissions: SupporterSubmission[];
  scholarshipSubmissions: ScholarshipSubmission[];
  contactMessages: ContactMessage[];
  menuItems?: MenuItem[];
  footerLinks?: FooterLinkItem[];
  customForms?: CustomForm[];
  formResponses?: FormResponse[];
  adminPasswordHash?: string;
  infinityFreeConfig?: InfinityFreeDbConfig;
  noticeCategories?: string[];
}
