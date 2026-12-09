import React, { useState, useRef } from 'react';
import {
  SiteData,
  CollegeNotice,
  NoticeAttachment,
  NewsItem,
  HeroSlide,
  CommitteeMember,
  SupporterSubmission,
  ScholarshipSubmission,
  ContactMessage,
  MenuItem,
  FooterLinkItem,
  InfinityFreeDbConfig,
} from '../types';
import { defaultMenuItems, defaultFooterLinks, initialSiteData } from '../data/initialData';
import {
  saveSiteData,
  resetSiteData,
  exportSiteDataAsJson,
  importSiteDataFromJson,
  setAdminAuth,
  getAdminPassword,
  setAdminPassword,
  setSyncedBaseline,
} from '../utils/storage';
import {
  testInfinityFreeConnection,
  fetchFromInfinityFree,
  saveToInfinityFree,
  generatePhpConfigSnippet,
  uploadFileToInfinityFree,
  shouldUseInfinityFreeApi,
} from '../utils/infinityFreeSync';
import {
  syncAllSiteDataToFirestore,
  loadSiteDataFromFirestore,
} from '../utils/firebaseSync';
import {
  Shield,
  Settings,
  Image as ImageIcon,
  FileText,
  Newspaper,
  User,
  Users,
  Inbox,
  Database,
  Lock,
  LogOut,
  Plus,
  Trash2,
  Edit2,
  Check,
  Download,
  Upload,
  AlertCircle,
  HelpCircle,
  Eye,
  EyeOff,
  ExternalLink,
  Server,
  Palette,
  ArrowUp,
  ArrowDown,
  Menu,
  RotateCcw,
  Link as LinkIcon,
  FileSpreadsheet,
  Paperclip,
  BookOpen,
  Building2,
  MessageSquare,
  ChevronDown,
  Calendar,
  RefreshCw,
  Copy,
  CheckCircle2,
  Globe,
  Key,
  HardDrive,
  Tag,
  FolderPlus,
  Phone,
  PhoneOff,
  ChevronRight,
  Search,
  X,
  Crop,
  Cloud,
} from 'lucide-react';
import { AdminFormsManager } from './AdminFormsManager';
import { NewsImageCropModal } from './NewsImageCropModal';
import { HeroBannerCropModal } from './HeroBannerCropModal';
import { NewsRichTextEditor } from './NewsRichTextEditor';
import {
  formatNewsContentToHtml,
  stripHtmlToPlainText,
} from '../utils/newsHtmlUtils';
import { sortItemsByDate, isoToBengaliDate, parseDateToIso } from '../utils/dateUtils';

const DEFAULT_NOTICE_CATEGORIES: string[] = [
  'এইচএসসি',
  'ডিগ্রী (পাস)',
  'অনার্স',
  'পরীক্ষা',
  'ভর্তি',
  'ফরম পূরণ',
  'ক্লাস রুটিন',
  'ছুটি',
  'বৃত্তি/উপবৃত্তি',
  'রেজিস্ট্রেশন',
  'একাডেমিক',
  'ফলাফল',
  'সাধারণ',
];

interface AdminPanelProps {
  data: SiteData;
  onDataChange: (newData: SiteData) => void;
  onNavigate: (page: string) => void;
  onLogout: () => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  data,
  onDataChange,
  onNavigate,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<
    | 'general'
    | 'theme'
    | 'menu'
    | 'footer'
    | 'forms'
    | 'slides'
    | 'about'
    | 'campus'
    | 'notices'
    | 'news'
    | 'president'
    | 'committee'
    | 'submissions'
    | 'infinityfree'
    | 'security'
  >('general');

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [menuSearchQuery, setMenuSearchQuery] = useState('');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [editingNoticeId, setEditingNoticeId] = useState<string | null>(null);
  const [noticeForm, setNoticeForm] = useState<Partial<CollegeNotice>>({});
  const [isAddingNotice, setIsAddingNotice] = useState(false);

  // ----------------- Notice Category State & Handlers -----------------
  const [isAddingNewCategory, setIsAddingNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryError, setNewCategoryError] = useState('');
  const [showCategoryManager, setShowCategoryManager] = useState(false);
  const [noticeFilterCategory, setNoticeFilterCategory] = useState('সকল');

  // Compute available notice categories from site data + defaults + existing notices
  const availableNoticeCategories = React.useMemo(() => {
    const fromData =
      data.noticeCategories && data.noticeCategories.length > 0
        ? data.noticeCategories
        : DEFAULT_NOTICE_CATEGORIES;
    const fromNotices = (data.collegeNotices || []).map((n) => n.category);
    const combined = [...fromData, ...fromNotices]
      .map((c) => (typeof c === 'string' ? c.trim() : ''))
      .filter((c): c is string => c.length > 0);
    return Array.from(new Set(combined));
  }, [data.noticeCategories, data.collegeNotices]);

  const handleAddNewNoticeCategory = (nameToAdd?: string) => {
    const rawName = nameToAdd !== undefined ? nameToAdd : newCategoryName;
    const cat = rawName.trim();
    if (!cat) {
      setNewCategoryError('ক্যাটাগরির নাম লিখুন');
      return;
    }
    if (availableNoticeCategories.includes(cat)) {
      setNoticeForm((prev) => ({ ...prev, category: cat }));
      setIsAddingNewCategory(false);
      setNewCategoryName('');
      setNewCategoryError('');
      return;
    }

    const currentBase =
      data.noticeCategories && data.noticeCategories.length > 0
        ? data.noticeCategories
        : DEFAULT_NOTICE_CATEGORIES;
    const updatedCategories = Array.from(new Set([...currentBase, cat]));
    const updatedSiteData: SiteData = {
      ...data,
      noticeCategories: updatedCategories,
    };
    onDataChange(updatedSiteData);
    saveSiteData(updatedSiteData);
    setNoticeForm((prev) => ({ ...prev, category: cat }));
    setIsAddingNewCategory(false);
    setNewCategoryName('');
    setNewCategoryError('');
  };

  const handleDeleteNoticeCategory = (catToDelete: string) => {
    if (window.confirm(`"${catToDelete}" ক্যাটাগরিটি তালিকা থেকে মুছে ফেলতে চান?`)) {
      const currentBase =
        data.noticeCategories && data.noticeCategories.length > 0
          ? data.noticeCategories
          : DEFAULT_NOTICE_CATEGORIES;
      const updatedCategories = currentBase.filter((c) => c !== catToDelete);
      const updatedSiteData: SiteData = {
        ...data,
        noticeCategories: updatedCategories,
      };
      onDataChange(updatedSiteData);
      saveSiteData(updatedSiteData);
      if (noticeForm.category === catToDelete) {
        setNoticeForm((prev) => ({ ...prev, category: 'সাধারণ' }));
      }
    }
  };

  const [editingNewsId, setEditingNewsId] = useState<string | null>(null);
  const [newsForm, setNewsForm] = useState<Partial<NewsItem>>({});
  const [isAddingNews, setIsAddingNews] = useState(false);
  const [cropModalSrc, setCropModalSrc] = useState<string | null>(null);
  const [newsContentError, setNewsContentError] = useState<string | null>(null);

  // ----------------- InfinityFree Database State & Handlers -----------------
  const [dbForm, setDbForm] = useState<InfinityFreeDbConfig>(() => {
    const cfg = data.infinityFreeConfig;
    return {
      apiUrl: cfg?.apiUrl || '/api.php',
      dbHost: cfg?.dbHost && !cfg.dbHost.includes('sql300') ? cfg.dbHost : 'sql208.infinityfree.com',
      dbName: cfg?.dbName && !cfg.dbName.includes('epiz_') ? cfg.dbName : 'if0_42907505_sgc_shibir',
      dbUser: cfg?.dbUser && !cfg.dbUser.includes('epiz_') ? cfg.dbUser : 'if0_42907505',
      dbPass: cfg?.dbPass || 'PSYdUgPqVgbdS',
      autoSync: cfg?.autoSync ?? true,
      enabled: true,
      lastSync: cfg?.lastSync || '',
    };
  });
  const [showDbPass, setShowDbPass] = useState(false);
  const [testingDb, setTestingDb] = useState(false);
  const [dbTestResult, setDbTestResult] = useState<{
    success: boolean;
    message: string;
    mode?: string;
    details?: any;
  } | null>(null);
  const [syncingDb, setSyncingDb] = useState(false);
  const [dbSyncResult, setDbSyncResult] = useState<{ success: boolean; message: string } | null>(null);
  const [pullingDb, setPullingDb] = useState(false);
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [firebaseSyncing, setFirebaseSyncing] = useState(false);
  const [firebaseSyncMsg, setFirebaseSyncMsg] = useState<{ success: boolean; message: string } | null>(null);

  const handleSyncToFirebase = async () => {
    setFirebaseSyncing(true);
    setFirebaseSyncMsg(null);
    try {
      await syncAllSiteDataToFirestore(data);
      setSyncedBaseline(data);
      setFirebaseSyncMsg({
        success: true,
        message: 'ওয়েবসাইটের সকল নোটিশ, সংবাদ ও তথ্য সফলভাবে Firebase Cloud ডাটাবেজে সংরক্ষিত হয়েছে!',
      });
    } catch (err: any) {
      setFirebaseSyncMsg({
        success: false,
        message: `ক্লাউড সিঙ্ক ব্যর্থ হয়েছে: ${err?.message || 'অজানা ত্রুটি'}`,
      });
    } finally {
      setFirebaseSyncing(false);
    }
  };

  const handlePullFromFirebase = async () => {
    setFirebaseSyncing(true);
    setFirebaseSyncMsg(null);
    try {
      const remote = await loadSiteDataFromFirestore(data);
      if (remote) {
        setSyncedBaseline(remote);
        onDataChange(remote);
        setFirebaseSyncMsg({
          success: true,
          message: 'Firebase Cloud ডাটাবেজ থেকে সর্বশেষ সব তথ্য ওয়েবসাইটে লোড করা হয়েছে!',
        });
      } else {
        setFirebaseSyncMsg({
          success: false,
          message: 'ক্লাউড ডাটাবেজ থেকে তথ্য আনা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করুন।',
        });
      }
    } catch (err: any) {
      setFirebaseSyncMsg({
        success: false,
        message: `ডাটা লোড ব্যর্থ হয়েছে: ${err?.message || 'অজানা ত্রুটি'}`,
      });
    } finally {
      setFirebaseSyncing(false);
    }
  };

  const handleSaveDbConfig = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const updated: SiteData = {
      ...data,
      infinityFreeConfig: {
        ...dbForm,
        lastSync: new Date().toLocaleString('bn-BD'),
      },
    };
    saveSiteData(updated);
    onDataChange(updated);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleTestDbConnection = async () => {
    setTestingDb(true);
    setDbTestResult(null);
    try {
      const res = await testInfinityFreeConnection(dbForm.apiUrl, {
        host: dbForm.dbHost,
        user: dbForm.dbUser,
        pass: dbForm.dbPass,
        name: dbForm.dbName,
      });
      setDbTestResult(res);
    } catch (err: any) {
      setDbTestResult({
        success: false,
        message: `ত্রুটি: ${err.message || 'কানেক্ট করা সম্ভব হয়নি'}`,
      });
    } finally {
      setTestingDb(false);
    }
  };

  const handleSyncToInfinityFree = async () => {
    setSyncingDb(true);
    setDbSyncResult(null);
    try {
      const res = await saveToInfinityFree(dbForm.apiUrl, data);
      setDbSyncResult(res);
      if (res.success) {
        const updated = {
          ...data,
          infinityFreeConfig: {
            ...dbForm,
            enabled: true,
            lastSync: new Date().toLocaleString('bn-BD'),
          },
        };
        saveSiteData(updated);
        onDataChange(updated);
        setDbForm(updated.infinityFreeConfig);
      }
    } catch (err: any) {
      setDbSyncResult({
        success: false,
        message: `সিঙ্ক ব্যর্থ: ${err.message || 'ডাটা পাঠানো যায়নি'}`,
      });
    } finally {
      setSyncingDb(false);
    }
  };

  const handlePullFromInfinityFree = async () => {
    if (
      !window.confirm(
        'ইনফিনিটি-ফ্রি ডাটাবেজ থেকে ডাটা লোড করলে বর্তমান মেমোরির ডাটা প্রতিস্থাপিত হবে। আপনি কি নিশ্চিত?'
      )
    ) {
      return;
    }
    setPullingDb(true);
    setDbSyncResult(null);
    try {
      const remoteData = await fetchFromInfinityFree(dbForm.apiUrl);
      if (remoteData) {
        saveSiteData(remoteData);
        onDataChange(remoteData);
        setDbSyncResult({
          success: true,
          message: 'ইনফিনিটি-ফ্রি ডাটাবেজ থেকে সফলভাবে সমস্ত ডাটা ওয়েবসাইটে লোড হয়েছে!',
        });
      } else {
        setDbSyncResult({
          success: false,
          message: 'ডাটাবেজে কোনো তথ্য পাওয়া যায়নি বা রেসপন্স ফরম্যাট সঠিক নয়।',
        });
      }
    } catch (err: any) {
      setDbSyncResult({
        success: false,
        message: `ডাটা আনা সম্ভব হয়নি: ${err.message || 'ত্রুটি'}`,
      });
    } finally {
      setPullingDb(false);
    }
  };

  const handleDownloadApiPhp = () => {
    fetch('/api.php')
      .then((res) => res.text())
      .then((text) => {
        const blob = new Blob([text], { type: 'application/x-httpd-php' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'api.php';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      })
      .catch(() => {
        alert('api.php ফাইলটি ডাউনলোড করা যায়নি।');
      });
  };

  const handleDownloadDbConfigPhp = () => {
    const snippet = generatePhpConfigSnippet({
      dbHost: dbForm.dbHost,
      dbUser: dbForm.dbUser,
      dbPass: dbForm.dbPass,
      dbName: dbForm.dbName,
    });
    const blob = new Blob([snippet], { type: 'application/x-httpd-php' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'db_config.php';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadGeneratedConfig = handleDownloadDbConfigPhp;

  const handleDownloadDbSql = () => {
    fetch('/db_setup.sql')
      .then((res) => res.text())
      .then((content) => {
        const blob = new Blob([content], { type: 'application/sql' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'db_setup.sql';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      })
      .catch(() => {
        window.open('/db_setup.sql', '_blank');
      });
  };

  // ----------------- Committee Members State & Handlers -----------------
  const [editingCommitteeId, setEditingCommitteeId] = useState<string | null>(null);
  const [committeeForm, setCommitteeForm] = useState<Partial<CommitteeMember>>({});
  const [isAddingCommittee, setIsAddingCommittee] = useState(false);

  const handleSaveCommitteeMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!committeeForm.name || !committeeForm.designation) return;

    let updatedCommittee: CommitteeMember[];
    if (editingCommitteeId) {
      updatedCommittee = data.committeeMembers.map((m) =>
        m.id === editingCommitteeId ? ({ ...m, ...committeeForm } as CommitteeMember) : m
      );
    } else {
      const newMember: CommitteeMember = {
        id: 'member-' + Date.now(),
        name: committeeForm.name || '',
        designation: committeeForm.designation || 'দায়িত্বশীল',
        department: committeeForm.department || 'সান্তাহার সরকারি কলেজ',
        session: committeeForm.session || '২০২৩-২৪',
        phone: committeeForm.phone || '',
        email: committeeForm.email || '',
        photoUrl: committeeForm.photoUrl || '',
        isHidden: !!committeeForm.isHidden,
      };
      updatedCommittee = [...data.committeeMembers, newMember];
    }

    const updated = { ...data, committeeMembers: updatedCommittee };
    onDataChange(updated);
    saveSiteData(updated);
    setEditingCommitteeId(null);
    setIsAddingCommittee(false);
    setCommitteeForm({});
    showSavedAlert();
  };

  const handleToggleHideMember = (id: string) => {
    const updatedCommittee = data.committeeMembers.map((m) =>
      m.id === id ? { ...m, isHidden: !m.isHidden } : m
    );
    const updated = { ...data, committeeMembers: updatedCommittee };
    onDataChange(updated);
    saveSiteData(updated);
    showSavedAlert();
  };

  const handleToggleHideAllMembers = (hide: boolean) => {
    const updatedCommittee = data.committeeMembers.map((m) => ({
      ...m,
      isHidden: hide,
    }));
    const updated = { ...data, committeeMembers: updatedCommittee };
    onDataChange(updated);
    saveSiteData(updated);
    showSavedAlert();
  };

  const handleToggleHideCommitteeSection = (hide: boolean) => {
    const updated = { ...data, hideCommitteeSection: hide };
    onDataChange(updated);
    saveSiteData(updated);
    showSavedAlert();
  };

  const handleDeleteCommitteeMember = (id: string) => {
    if (confirm('আপনি কি এই দায়িত্বশীল সদস্যের তথ্য মুছে ফেলতে চান?')) {
      const updatedCommittee = data.committeeMembers.filter((m) => m.id !== id);
      const updated = { ...data, committeeMembers: updatedCommittee };
      onDataChange(updated);
      saveSiteData(updated);
      showSavedAlert();
    }
  };

  const handleMoveCommitteeMember = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= data.committeeMembers.length) return;
    const newMembers = [...data.committeeMembers];
    const temp = newMembers[index];
    newMembers[index] = newMembers[targetIndex];
    newMembers[targetIndex] = temp;
    const updated = { ...data, committeeMembers: newMembers };
    onDataChange(updated);
    saveSiteData(updated);
    showSavedAlert();
  };

  const handleMemberPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          setCommitteeForm((prev) => ({ ...prev, photoUrl: reader.result as string }));
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const [currentPasswordInput, setCurrentPasswordInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassFields, setShowPassFields] = useState(false);
  const [passChangeError, setPassChangeError] = useState('');
  const [passChangeSuccess, setPassChangeSuccess] = useState(false);

  const showSavedAlert = () => {
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  // ----------------- Navigation Menu State & Handlers -----------------
  const [editingMenuId, setEditingMenuId] = useState<string | null>(null);
  const [isAddingMenu, setIsAddingMenu] = useState(false);
  const [menuForm, setMenuForm] = useState<Partial<MenuItem>>({
    label: '',
    linkType: 'page',
    pageId: 'home',
    externalUrl: '',
    openInNewTab: false,
    isVisible: true,
  });

  const availablePages = [
    { id: 'home', name: 'হোম (Home)' },
    { id: 'college-notice', name: 'কলেজ নোটিশ (College Notice)' },
    { id: 'about', name: 'সংক্ষিপ্ত পরিচিতি (About Us)' },
    { id: 'mission', name: 'লক্ষ্য ও কর্মসূচি (Mission & Program)' },
    { id: 'news', name: 'সংবাদ ও পোস্ট (News & Activities)' },
    { id: 'campus', name: 'কার্যক্রম ও ক্যাম্পাস (Campus & Initiatives)' },
    { id: 'leadership', name: 'সাংগঠনিক কাঠামো (Committee & Leadership)' },
    { id: 'event-forms', name: '📋 ইভেন্ট ও কাস্টম ফরমসমূহ (All Event Forms)' },
    ...(data.customForms || []).map((f) => ({
      id: f.id,
      name: `📝 ফরম: ${f.title}`,
    })),
    { id: 'supporter-form', name: 'সমর্থক ফরম (Supporter Form)' },
    { id: 'scholarship', name: 'শিক্ষাবৃত্তি আবেদন (Scholarship Application)' },
    { id: 'contact', name: 'যোগাযোগ ও এহতেসাব (Contact & Feedback)' },
    { id: 'admin', name: 'শিবির প্রশাসন (Admin Portal)' },
  ];

  const currentMenuItems: MenuItem[] =
    data.menuItems && data.menuItems.length > 0 ? data.menuItems : defaultMenuItems;

  const handleStartAddMenu = () => {
    setEditingMenuId(null);
    setMenuForm({
      label: '',
      linkType: 'page',
      pageId: 'home',
      externalUrl: '',
      openInNewTab: false,
      isVisible: true,
    });
    setIsAddingMenu(true);
  };

  const handleStartEditMenu = (item: MenuItem) => {
    setEditingMenuId(item.id);
    setMenuForm({ ...item });
    setIsAddingMenu(true);
  };

  const handleSaveMenuItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!menuForm.label?.trim()) {
      alert('অনুগ্রহ করে মেনুর নাম বা টাইটেল প্রদান করুন।');
      return;
    }

    if (menuForm.linkType === 'external' && !menuForm.externalUrl?.trim()) {
      alert('অনুগ্রহ করে বাহ্যিক ওয়েব লিঙ্ক (URL) প্রদান করুন।');
      return;
    }

    let updatedMenus: MenuItem[];
    if (editingMenuId) {
      updatedMenus = currentMenuItems.map((item) =>
        item.id === editingMenuId ? ({ ...item, ...menuForm } as MenuItem) : item
      );
    } else {
      const newItem: MenuItem = {
        id: 'menu-' + Date.now(),
        label: menuForm.label.trim(),
        linkType: menuForm.linkType || 'page',
        pageId: menuForm.linkType === 'page' ? menuForm.pageId || 'home' : undefined,
        externalUrl: menuForm.linkType === 'external' ? menuForm.externalUrl?.trim() || '' : undefined,
        openInNewTab: !!menuForm.openInNewTab,
        isVisible: menuForm.isVisible !== false,
      };
      updatedMenus = [...currentMenuItems, newItem];
    }

    const updated = { ...data, menuItems: updatedMenus };
    onDataChange(updated);
    saveSiteData(updated);
    setIsAddingMenu(false);
    setEditingMenuId(null);
    setMenuForm({});
    showSavedAlert();
  };

  const handleDeleteMenuItem = (id: string) => {
    if (currentMenuItems.length <= 1) {
      alert('কমপক্ষে একটি মেনু আইটেম ওয়েবসাইটে থাকা আবশ্যক।');
      return;
    }
    if (confirm('আপনি কি নিশ্চিত যে এই মেনু আইটেমটি মুছে ফেলতে চান?')) {
      const updatedMenus = currentMenuItems.filter((m) => m.id !== id);
      const updated = { ...data, menuItems: updatedMenus };
      onDataChange(updated);
      saveSiteData(updated);
      showSavedAlert();
    }
  };

  const handleMoveMenu = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= currentMenuItems.length) return;

    const newItems = [...currentMenuItems];
    const temp = newItems[index];
    newItems[index] = newItems[targetIndex];
    newItems[targetIndex] = temp;

    const updated = { ...data, menuItems: newItems };
    onDataChange(updated);
    saveSiteData(updated);
    showSavedAlert();
  };

  const handleToggleMenuVisibility = (id: string) => {
    const updatedMenus = currentMenuItems.map((m) =>
      m.id === id ? { ...m, isVisible: m.isVisible === false ? true : false } : m
    );
    const updated = { ...data, menuItems: updatedMenus };
    onDataChange(updated);
    saveSiteData(updated);
    showSavedAlert();
  };

  const handleResetMenuToDefault = () => {
    if (
      confirm(
        'আপনি কি সকল মেনু ডিফল্ট প্রাথমিক অবস্থায় ফিরিয়ে নিতে চান? এতে আপনার কাস্টম মেনু রদবদল মুছে যাবে।'
      )
    ) {
      const updated = { ...data, menuItems: defaultMenuItems };
      onDataChange(updated);
      saveSiteData(updated);
      showSavedAlert();
    }
  };

  // ----------------- Footer Links State & Handlers -----------------
  const [editingFooterLinkId, setEditingFooterLinkId] = useState<string | null>(null);
  const [isAddingFooterLink, setIsAddingFooterLink] = useState(false);
  const [footerLinkForm, setFooterLinkForm] = useState<Partial<FooterLinkItem>>({
    label: '',
    linkType: 'page',
    pageId: 'home',
    externalUrl: '',
    column: 'quick',
    openInNewTab: false,
    isVisible: true,
  });

  const currentFooterLinks: FooterLinkItem[] =
    data.footerLinks !== undefined && Array.isArray(data.footerLinks)
      ? data.footerLinks
      : defaultFooterLinks;

  const handleStartAddFooterLink = (defaultColumn: 'quick' | 'services' = 'quick') => {
    setEditingFooterLinkId(null);
    setFooterLinkForm({
      label: '',
      linkType: 'page',
      pageId: 'home',
      externalUrl: '',
      column: defaultColumn,
      openInNewTab: false,
      isVisible: true,
    });
    setIsAddingFooterLink(true);
  };

  const handleStartEditFooterLink = (item: FooterLinkItem) => {
    setEditingFooterLinkId(item.id);
    setFooterLinkForm({ ...item });
    setIsAddingFooterLink(true);
  };

  const handleSaveFooterLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!footerLinkForm.label?.trim()) {
      alert('অনুগ্রহ করে ফুটার লিঙ্কের নাম বা শিরোনাম প্রদান করুন।');
      return;
    }

    if (footerLinkForm.linkType === 'external' && !footerLinkForm.externalUrl?.trim()) {
      alert('অনুগ্রহ করে বাহ্যিক ওয়েব লিঙ্ক (URL) প্রদান করুন।');
      return;
    }

    let updatedLinks: FooterLinkItem[];
    if (editingFooterLinkId) {
      updatedLinks = currentFooterLinks.map((item) =>
        item.id === editingFooterLinkId ? ({ ...item, ...footerLinkForm } as FooterLinkItem) : item
      );
    } else {
      const newItem: FooterLinkItem = {
        id: 'fl-' + Date.now(),
        label: footerLinkForm.label.trim(),
        linkType: footerLinkForm.linkType || 'page',
        pageId: footerLinkForm.linkType === 'page' ? footerLinkForm.pageId || 'home' : undefined,
        externalUrl:
          footerLinkForm.linkType === 'external' ? footerLinkForm.externalUrl?.trim() || '' : undefined,
        column: footerLinkForm.column || 'quick',
        openInNewTab: !!footerLinkForm.openInNewTab,
        isVisible: footerLinkForm.isVisible !== false,
      };
      updatedLinks = [...currentFooterLinks, newItem];
    }

    const updated = { ...data, footerLinks: updatedLinks };
    onDataChange(updated);
    saveSiteData(updated);
    setIsAddingFooterLink(false);
    setEditingFooterLinkId(null);
    setFooterLinkForm({});
    showSavedAlert();
  };

  const handleDeleteFooterLink = (id: string) => {
    if (confirm('আপনি কি নিশ্চিত যে এই ফুটার লিঙ্কটি মুছে ফেলতে চান?')) {
      const updatedLinks = currentFooterLinks.filter((l) => l.id !== id);
      const updated = { ...data, footerLinks: updatedLinks };
      onDataChange(updated);
      saveSiteData(updated);
      showSavedAlert();
    }
  };

  const handleMoveFooterLink = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= currentFooterLinks.length) return;

    const newItems = [...currentFooterLinks];
    const temp = newItems[index];
    newItems[index] = newItems[targetIndex];
    newItems[targetIndex] = temp;

    const updated = { ...data, footerLinks: newItems };
    onDataChange(updated);
    saveSiteData(updated);
    showSavedAlert();
  };

  const handleToggleFooterLinkVisibility = (id: string) => {
    const updatedLinks = currentFooterLinks.map((l) =>
      l.id === id ? { ...l, isVisible: l.isVisible === false ? true : false } : l
    );
    const updated = { ...data, footerLinks: updatedLinks };
    onDataChange(updated);
    saveSiteData(updated);
    showSavedAlert();
  };

  const handleResetFooterLinksToDefault = () => {
    if (
      confirm(
        'আপনি কি ফুটার লিঙ্কসমূহকে ডিফল্ট তালিকায় ফিরিয়ে নিতে চান? এতে আপনার কাস্টম লিঙ্ক ও রদবদল মুছে যাবে।'
      )
    ) {
      const updated = { ...data, footerLinks: defaultFooterLinks };
      onDataChange(updated);
      saveSiteData(updated);
      setIsAddingFooterLink(false);
      setEditingFooterLinkId(null);
      showSavedAlert();
    }
  };

  const handleUpdateGeneral = (field: string, value: any) => {
    const updated: SiteData = {
      ...data,
      generalSettings: {
        ...data.generalSettings,
        [field]: value,
      },
    };
    if (field === 'activeTheme') {
      localStorage.setItem('sgc_active_theme', value);
      document.documentElement.setAttribute('data-theme', value);
      window.dispatchEvent(new Event('sgc_data_updated'));
    }
    onDataChange(updated);
    saveSiteData(updated);
    showSavedAlert();
  };

  // ----------------- Hero Cover Banners Slider -----------------
  const [heroBannerCropState, setHeroBannerCropState] = useState<{
    src: string;
    targetIndex: number | null;
  } | null>(null);
  const heroBannerFileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingBannerTargetRef = useRef<number | null>(null);

  const handleUpdateSlide = (index: number, field: string, val: string) => {
    const newSlides = [...data.heroSlides];
    newSlides[index] = { ...newSlides[index], [field]: val };
    const updated = { ...data, heroSlides: newSlides };
    onDataChange(updated);
    saveSiteData(updated);
    showSavedAlert();
  };

  const handleTriggerBannerUpload = (targetIndex: number | null) => {
    pendingBannerTargetRef.current = targetIndex;
    if (heroBannerFileInputRef.current) {
      heroBannerFileInputRef.current.value = '';
      heroBannerFileInputRef.current.click();
    }
  };

  const handleHeroBannerFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        setHeroBannerCropState({
          src: reader.result,
          targetIndex: pendingBannerTargetRef.current,
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleBannerCropComplete = (croppedBannerDataUrl: string) => {
    if (!heroBannerCropState) return;
    const { targetIndex } = heroBannerCropState;

    if (targetIndex === null) {
      const nextIndex = (data.heroSlides || []).length + 1;
      const newSlide: HeroSlide = {
        id: 'slide-' + Date.now(),
        imageUrl: croppedBannerDataUrl,
        altText: `সান্তাহার সরকারি কলেজ ছাত্রশিবির ব্যানার #${nextIndex}`,
        targetLink: 'none',
      };
      const updated = { ...data, heroSlides: [...(data.heroSlides || []), newSlide] };
      onDataChange(updated);
      saveSiteData(updated);
    } else {
      const newSlides = [...(data.heroSlides || [])];
      newSlides[targetIndex] = {
        ...newSlides[targetIndex],
        imageUrl: croppedBannerDataUrl,
      };
      const updated = { ...data, heroSlides: newSlides };
      onDataChange(updated);
      saveSiteData(updated);
    }

    setHeroBannerCropState(null);
    showSavedAlert();
  };

  const handleAddStarterSlide = () => {
    const idx = (data.heroSlides || []).length;
    const newSlide: HeroSlide = {
      id: 'slide-' + Date.now(),
      imageUrl: `/images/hero-banner-${(idx % 2) + 1}.svg`,
      altText: `সান্তাহার সরকারি কলেজ ছাত্রশিবির ব্যানার #${idx + 1}`,
      targetLink: 'none',
    };
    const updated = { ...data, heroSlides: [...(data.heroSlides || []), newSlide] };
    onDataChange(updated);
    saveSiteData(updated);
    showSavedAlert();
  };

  const handleDeleteSlide = (index: number) => {
    if (data.heroSlides.length <= 1) {
      alert('কমপক্ষে একটি স্লাইড থাকা আবশ্যক।');
      return;
    }
    const newSlides = data.heroSlides.filter((_, i) => i !== index);
    const updated = { ...data, heroSlides: newSlides };
    onDataChange(updated);
    saveSiteData(updated);
    showSavedAlert();
  };

  const handleMoveSlide = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= data.heroSlides.length) return;
    const newSlides = [...data.heroSlides];
    const temp = newSlides[index];
    newSlides[index] = newSlides[targetIndex];
    newSlides[targetIndex] = temp;
    const updated = { ...data, heroSlides: newSlides };
    onDataChange(updated);
    saveSiteData(updated);
    showSavedAlert();
  };

  // ----------------- About & History -----------------
  const handleUpdateAbout = (field: string, val: string) => {
    const updated = {
      ...data,
      aboutText: {
        ...data.aboutText,
        [field]: val,
      },
    };
    onDataChange(updated);
    saveSiteData(updated);
    showSavedAlert();
  };

  // ----------------- Campus Activities Tabs -----------------
  const handleUpdateCampusTab = (index: number, field: string, val: any) => {
    const newTabs = [...data.campusTabs];
    newTabs[index] = { ...newTabs[index], [field]: val };
    const updated = { ...data, campusTabs: newTabs };
    onDataChange(updated);
    saveSiteData(updated);
    showSavedAlert();
  };

  const handleAddCampusPoint = (tabIndex: number) => {
    const newTabs = [...data.campusTabs];
    const currentPoints = newTabs[tabIndex].points || [];
    newTabs[tabIndex] = {
      ...newTabs[tabIndex],
      points: [...currentPoints, 'নতুন কার্যক্রম বা সুবিধা বিবরণ'],
    };
    const updated = { ...data, campusTabs: newTabs };
    onDataChange(updated);
    saveSiteData(updated);
    showSavedAlert();
  };

  const handleUpdateCampusPoint = (tabIndex: number, pointIndex: number, val: string) => {
    const newTabs = [...data.campusTabs];
    const currentPoints = [...(newTabs[tabIndex].points || [])];
    currentPoints[pointIndex] = val;
    newTabs[tabIndex] = { ...newTabs[tabIndex], points: currentPoints };
    const updated = { ...data, campusTabs: newTabs };
    onDataChange(updated);
    saveSiteData(updated);
    showSavedAlert();
  };

  const handleDeleteCampusPoint = (tabIndex: number, pointIndex: number) => {
    const newTabs = [...data.campusTabs];
    const currentPoints = (newTabs[tabIndex].points || []).filter((_, i) => i !== pointIndex);
    newTabs[tabIndex] = { ...newTabs[tabIndex], points: currentPoints };
    const updated = { ...data, campusTabs: newTabs };
    onDataChange(updated);
    saveSiteData(updated);
    showSavedAlert();
  };

  // ----------------- Contact Messages -----------------
  const handleToggleMessageRead = (id: string) => {
    const updatedMsgs = (data.contactMessages || []).map((m) =>
      m.id === id ? { ...m, isRead: !m.isRead } : m
    );
    const updated = { ...data, contactMessages: updatedMsgs };
    onDataChange(updated);
    saveSiteData(updated);
    showSavedAlert();
  };

  const handleDeleteContactMessage = (id: string) => {
    if (confirm('আপনি কি এই বার্তাটি মুছে ফেলতে চান?')) {
      const updatedMsgs = (data.contactMessages || []).filter((m) => m.id !== id);
      const updated = { ...data, contactMessages: updatedMsgs };
      onDataChange(updated);
      saveSiteData(updated);
      showSavedAlert();
    }
  };

  // ----------------- College Notices -----------------
  const handleSaveNotice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeForm.title) {
      alert('অনুগ্রহ করে নোটিশের শিরোনাম লিখুন।');
      return;
    }

    let updatedNotices: CollegeNotice[];
    if (editingNoticeId) {
      updatedNotices = data.collegeNotices.map((n) =>
        n.id === editingNoticeId
          ? ({
              ...n,
              ...noticeForm,
              content: '',
              attachments: noticeForm.attachments || n.attachments || [],
              fileUrl:
                noticeForm.fileUrl && noticeForm.fileUrl !== '#'
                  ? noticeForm.fileUrl
                  : noticeForm.attachments?.[0]?.url || n.fileUrl || '#',
            } as CollegeNotice)
          : n
      );
    } else {
      const newNotice: CollegeNotice = {
        id: 'notice-' + Date.now(),
        title: noticeForm.title || '',
        date:
          noticeForm.date ||
          new Date().toLocaleDateString('bn-BD', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          }),
        category: noticeForm.category || 'সাধারণ',
        content: '',
        fileName:
          noticeForm.fileName ||
          noticeForm.attachments?.[0]?.name ||
          (noticeForm.title ? `${noticeForm.title}.pdf` : 'Notice.pdf'),
        fileUrl:
          noticeForm.fileUrl && noticeForm.fileUrl !== '#'
            ? noticeForm.fileUrl
            : noticeForm.attachments?.[0]?.url || '#',
        isImportant: !!noticeForm.isImportant,
        attachments: noticeForm.attachments || [],
      };
      updatedNotices = [newNotice, ...data.collegeNotices];
    }

    // Sort notices by date descending (latest date on top, oldest date at the bottom)
    updatedNotices = sortItemsByDate<CollegeNotice>(updatedNotices);

    // Auto-save any newly entered category so it appears in the dropdown permanently
    const chosenCategory = (noticeForm.category || 'সাধারণ').trim();
    const currentBase =
      data.noticeCategories && data.noticeCategories.length > 0
        ? data.noticeCategories
        : DEFAULT_NOTICE_CATEGORIES;
    let updatedCategories = currentBase;
    if (chosenCategory && !currentBase.includes(chosenCategory)) {
      updatedCategories = [...currentBase, chosenCategory];
    }

    const updated = {
      ...data,
      collegeNotices: updatedNotices,
      noticeCategories: updatedCategories,
    };
    onDataChange(updated);
    saveSiteData(updated);
    setEditingNoticeId(null);
    setIsAddingNotice(false);
    setNoticeForm({});
    setIsAddingNewCategory(false);
    setNewCategoryName('');
    setNewCategoryError('');
    showSavedAlert();
  };

  const [isProcessingNoticeFiles, setIsProcessingNoticeFiles] = useState(false);
  const [editingAttId, setEditingAttId] = useState<string | null>(null);
  const [editingAttName, setEditingAttName] = useState<string>('');

  const handleStartRenameAttachment = (attId: string, currentName: string) => {
    setEditingAttId(attId);
    setEditingAttName(currentName);
  };

  const handleSaveRenamedAttachment = (attId: string) => {
    const trimmed = editingAttName.trim();
    if (!trimmed) {
      alert('ফাইলের নাম ফাঁকা রাখা যাবে না।');
      return;
    }
    setNoticeForm((prev) => {
      const oldAtt = prev.attachments?.find((a) => a.id === attId);
      const updatedAtts = (prev.attachments || []).map((a) =>
        a.id === attId ? { ...a, name: trimmed } : a
      );
      // Synchronize with noticeForm.fileName if it was empty, matched old name, or was the first attachment
      let updatedFileName = prev.fileName;
      if (!prev.fileName || prev.fileName === oldAtt?.name || prev.attachments?.[0]?.id === attId) {
        updatedFileName = trimmed;
      }
      return {
        ...prev,
        attachments: updatedAtts,
        fileName: updatedFileName,
      };
    });
    setEditingAttId(null);
    setEditingAttName('');
  };

  const handleNoticeFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsProcessingNoticeFiles(true);
    const newAttachments: NoticeAttachment[] = [];
    const apiUrl = data.infinityFreeConfig?.apiUrl || '/api.php';

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const lowerName = file.name.toLowerCase();
      const isPdf =
        file.type === 'application/pdf' || lowerName.endsWith('.pdf');
      const isImage =
        file.type.startsWith('image/') ||
        /\.(jpg|jpeg|png|webp|gif|svg|bmp|heic|heif)$/i.test(lowerName);
      const attType: 'pdf' | 'image' = isImage ? 'image' : 'pdf';

      let finalUrl = '';
      // 1. Try uploading as a real file to InfinityFree PHP API /uploads/ folder ONLY if PHP backend is active
      if (shouldUseInfinityFreeApi(apiUrl)) {
        try {
          const uploadRes = await uploadFileToInfinityFree(apiUrl, file);
          if (uploadRes && uploadRes.success && uploadRes.url) {
            finalUrl = uploadRes.url;
          }
        } catch (uploadErr) {
          console.warn('Server upload not reachable, using direct data URL + Firestore storage:', uploadErr);
        }
      }

      // 2. Read as data URL (Firestore sync automatically compresses large images & chunks large PDFs)
      if (!finalUrl) {
        finalUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            resolve(typeof reader.result === 'string' ? reader.result : '');
          };
          reader.readAsDataURL(file);
        });
      }

      if (finalUrl) {
        newAttachments.push({
          id: 'att-' + Date.now() + '-' + Math.random().toString(36).substr(2, 6),
          name: file.name,
          type: attType,
          url: finalUrl,
          size: file.size,
        });
      }
    }

    setNoticeForm((prev) => {
      const currentAtts = prev.attachments || [];
      const combined = [...currentAtts, ...newAttachments];
      const firstPdf = combined.find((a) => a.type === 'pdf');
      const originalName = (firstPdf ? firstPdf.name : combined[0]?.name) || '';
      return {
        ...prev,
        attachments: combined,
        fileName: originalName,
      };
    });

    setIsProcessingNoticeFiles(false);
    e.target.value = '';
  };

  const handleRemoveNoticeAttachment = (attId: string) => {
    setNoticeForm((prev) => {
      const remaining = (prev.attachments || []).filter((a) => a.id !== attId);
      const firstPdf = remaining.find((a) => a.type === 'pdf');
      const newPrimary = (firstPdf ? firstPdf.name : remaining[0]?.name) || '';
      return {
        ...prev,
        attachments: remaining,
        fileName: prev.fileName === prev.attachments?.find((a) => a.id === attId)?.name ? newPrimary : prev.fileName,
      };
    });
    if (editingAttId === attId) {
      setEditingAttId(null);
      setEditingAttName('');
    }
  };

  const handleDeleteNotice = (id: string) => {
    if (confirm('আপনি কি নিশ্চিত যে এই নোটিশটি ডিলিট করতে চান?')) {
      const updatedNotices = data.collegeNotices.filter((n) => n.id !== id);
      const updated = { ...data, collegeNotices: updatedNotices };
      onDataChange(updated);
      saveSiteData(updated);
      showSavedAlert();
    }
  };

  // ----------------- News & Posts -----------------
  const handleNewsPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const src = event.target?.result as string;
      if (!src) return;
      // Open interactive cropper modal so admin can frame card preview while keeping full image
      setCropModalSrc(src);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveNews = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsForm.title?.trim()) return;

    const plainBody = stripHtmlToPlainText(newsForm.content || '');
    const hasMediaBlock = /<(img|hr)\b/i.test(newsForm.content || '');
    if (!plainBody && !hasMediaBlock) {
      setNewsContentError('অনুগ্রহ করে সংবাদের পূর্ণ বিবরণ লিখুন।');
      return;
    }
    setNewsContentError(null);

    const sanitizedContent = formatNewsContentToHtml(newsForm.content || '');

    let updatedNews: NewsItem[];
    if (editingNewsId) {
      updatedNews = data.newsItems.map((n) =>
        n.id === editingNewsId
          ? ({ ...n, ...newsForm, content: sanitizedContent } as NewsItem)
          : n
      );
    } else {
      const newItem: NewsItem = {
        id: 'news-' + Date.now(),
        title: newsForm.title || '',
        date:
          newsForm.date ||
          new Date().toLocaleDateString('bn-BD', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          }),
        category: newsForm.category || 'সাংগঠনিক',
        excerpt: newsForm.excerpt || '',
        content: sanitizedContent,
        author: newsForm.author || 'প্রচার ও মিডিয়া বিভাগ',
        imageUrl: newsForm.imageUrl || '',
        croppedImageUrl: newsForm.croppedImageUrl || '',
      };
      updatedNews = [newItem, ...data.newsItems];
    }

    // Sort news by date descending (latest date on top, oldest date at the bottom)
    updatedNews = sortItemsByDate<NewsItem>(updatedNews);

    const updated = { ...data, newsItems: updatedNews };
    onDataChange(updated);
    saveSiteData(updated);
    setEditingNewsId(null);
    setIsAddingNews(false);
    setNewsForm({});
    showSavedAlert();
  };

  const handleDeleteNews = (id: string) => {
    if (confirm('আপনি কি এই সংবাদটি মুছে ফেলতে চান?')) {
      const updatedNews = data.newsItems.filter((n) => n.id !== id);
      const updated = { ...data, newsItems: updatedNews };
      onDataChange(updated);
      saveSiteData(updated);
      showSavedAlert();
    }
  };

  // ----------------- President Info & Photo -----------------
  const handlePresidentUpdate = (field: string, val: string) => {
    const updated = {
      ...data,
      presidentInfo: {
        ...data.presidentInfo,
        [field]: val,
      },
    };
    onDataChange(updated);
    saveSiteData(updated);
    showSavedAlert();
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          handlePresidentUpdate('photoUrl', reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // ----------------- Submissions Status Update -----------------
  const handleUpdateSupporterStatus = (id: string, newStatus: any) => {
    const updatedSubs = data.supporterSubmissions.map((s) =>
      s.id === id ? { ...s, status: newStatus } : s
    );
    const updated = { ...data, supporterSubmissions: updatedSubs };
    onDataChange(updated);
    saveSiteData(updated);
    showSavedAlert();
  };

  const exportSupportersCsv = () => {
    const headers = [
      'ID',
      'জমার তারিখ',
      'নাম (বাংলা)',
      'নাম (ইংরেজি)',
      'পিতার নাম',
      'শ্রেণি',
      'বিভাগ',
      'রোল',
      'মোবাইল',
      'রক্তের গ্রুপ',
      'বর্তমান ঠিকানা',
      'স্ট্যাটাস',
    ];
    const rows = data.supporterSubmissions.map((s) => [
      s.id,
      s.submittedAt,
      `"${s.nameBn}"`,
      `"${s.nameEn || ''}"`,
      `"${s.fatherName}"`,
      `"${s.classOrYear}"`,
      `"${s.department}"`,
      `"${s.collegeRoll}"`,
      `"${s.phone}"`,
      `"${s.bloodGroup}"`,
      `"${s.presentAddress}"`,
      `"${s.status}"`,
    ]);
    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `SGC_Supporters_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  // ----------------- Backup / Restore -----------------
  const handleJsonUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const content = event.target?.result as string;
          const restored = importSiteDataFromJson(content);
          onDataChange(restored);
          alert('ওয়েবসাইটের সমস্ত ডাটা সফলভাবে রিস্টোর করা হয়েছে!');
        } catch (err) {
          alert('ভুল ফাইল ফরম্যাট। অনুগ্রহ করে সঠিক JSON ব্যাকআপ ফাইল নির্বাচন করুন।');
        }
      };
      reader.readAsText(file);
    }
  };

  const handleReset = () => {
    if (
      confirm(
        'সতর্কবার্তা: আপনি কি সমস্ত তথ্য ডিফল্ট প্রাথমিক অবস্থায় ফিরিয়ে নিতে চান? এতে আপনার করা কাস্টমাইজেশন মুছে যেতে পারে।'
      )
    ) {
      const fresh = resetSiteData();
      onDataChange(fresh);
      alert('ডিফল্ট ডাটা রিস্টোর করা হয়েছে।');
    }
  };

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    setPassChangeError('');
    const activePass = getAdminPassword();

    if (currentPasswordInput !== activePass) {
      setPassChangeError('বর্তমান পাসওয়ার্ডটি সঠিক নয়! অনুগ্রহ করে সঠিক বর্তমান পাসওয়ার্ড দিন।');
      return;
    }
    if (newPassword.length < 4) {
      setPassChangeError('নতুন পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassChangeError('নতুন পাসওয়ার্ড এবং নিশ্চিতকরণ পাসওয়ার্ড মেলেনি!');
      return;
    }

    setAdminPassword(newPassword);
    setCurrentPasswordInput('');
    setNewPassword('');
    setConfirmPassword('');
    setPassChangeError('');
    setPassChangeSuccess(true);
    setTimeout(() => setPassChangeSuccess(false), 4000);
  };

  type AdminTabId =
    | 'notices'
    | 'news'
    | 'forms'
    | 'submissions'
    | 'slides'
    | 'about'
    | 'campus'
    | 'president'
    | 'committee'
    | 'general'
    | 'theme'
    | 'menu'
    | 'footer'
    | 'infinityfree'
    | 'security';

  interface AdminItemConfig {
    id: AdminTabId;
    label: string;
    shortDesc: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number | string | null;
    badgeColor?: string;
    tag?: string;
  }

  const menuGroups: { groupKey: string; groupTitle: string; items: AdminItemConfig[] }[] = [
    {
      groupKey: 'content',
      groupTitle: 'প্রকাশনা ও রেকর্ড',
      items: [
        {
          id: 'notices',
          label: 'কলেজ নোটিশ',
          shortDesc: 'নোটিশ প্রকাশ, ক্যাটাগরি ফিল্টার, পিডিএফ ও ফাইল সংযুক্তি',
          icon: FileText,
          badge: data.collegeNotices?.length || 0,
          badgeColor: 'bg-emerald-100 text-emerald-800',
        },
        {
          id: 'news',
          label: 'সংবাদ ও পোস্ট',
          shortDesc: 'সংবাদ প্রকাশনা, ফটো গ্যালারি ও শর্ট লিংক ব্যবস্থাপনা',
          icon: Newspaper,
          badge: data.newsItems?.length || 0,
          badgeColor: 'bg-blue-100 text-blue-800',
        },
        {
          id: 'forms',
          label: 'ইভেন্ট ও কাস্টম ফরম',
          shortDesc: 'নবীনবরণ ও কাস্টম রেজিস্ট্রেশন ফরম তৈরি ও ফিল্ড কন্ট্রোল',
          icon: FileSpreadsheet,
          badge: (data.customForms || []).length,
          badgeColor: 'bg-amber-100 text-amber-800',
        },
        {
          id: 'submissions',
          label: 'আবেদন তালিকা',
          shortDesc: 'শিক্ষার্থীদের পূরণকৃত সমর্থক ও ইভেন্ট ফরমের তথ্য',
          icon: Inbox,
          badge: data.supporterSubmissions?.length || 0,
          badgeColor: 'bg-purple-100 text-purple-800',
        },
      ],
    },
    {
      groupKey: 'pages',
      groupTitle: 'ওয়েবসাইট পাতা ও উপাদান',
      items: [
        {
          id: 'slides',
          label: 'হিরো ব্যানার স্লাইডার',
          shortDesc: 'Facebook কভার সাইজ (৮২০×৩১২) ব্যানার আপলোড, ক্রপ ও স্লাইডার নিয়ন্ত্রণ',
          icon: ImageIcon,
          badge: data.heroSlides?.length || 0,
          badgeColor: 'bg-slate-100 text-slate-700',
        },
        {
          id: 'about',
          label: 'পরিচিতি ও ইতিহাস',
          shortDesc: 'শাখা পরিচিতি, মূলনীতি ও কলেজের ঐতিহাসিক বিবরণ',
          icon: BookOpen,
        },
        {
          id: 'campus',
          label: 'ক্যাম্পাস কার্যক্রম',
          shortDesc: 'দাওয়াতি, একাডেমিক ও সেবামূলক ক্যাম্পাস কার্যক্রমের ট্যাব',
          icon: Building2,
          badge: data.campusTabs?.length || 0,
          badgeColor: 'bg-slate-100 text-slate-700',
        },
        {
          id: 'president',
          label: 'সভাপতির বাণী',
          shortDesc: 'শাখা সভাপতি ও সেক্রেটারির বার্তা ও ছবি আপডেট',
          icon: User,
        },
        {
          id: 'committee',
          label: 'সাংগঠনিক কাঠামো',
          shortDesc: 'কমিটি সদস্যবৃন্দ, পদবি ও ফোন নম্বরের দৃশ্যমানতা',
          icon: Users,
          badge: data.committeeMembers?.length || 0,
          badgeColor: data.hideCommitteeSection ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-800',
          tag: data.hideCommitteeSection ? 'লুকানো' : undefined,
        },
      ],
    },
    {
      groupKey: 'settings',
      groupTitle: 'সেটিংস ও কনফিগারেশন',
      items: [
        {
          id: 'general',
          label: 'সাধারণ ও এসইও (SEO)',
          shortDesc: 'ওয়েবসাইট টাইটেল, লোগো, ফোন নম্বর দৃশ্যমানতা ও মেটা ট্যাগ',
          icon: Settings,
        },
        {
          id: 'theme',
          label: 'ওয়েবসাইট থিম',
          shortDesc: 'কালার স্কিম, ফন্ট সাইজ ও ভিজ্যুয়াল স্টাইল পরিবর্তন',
          icon: Palette,
        },
        {
          id: 'menu',
          label: 'নেভিগেশন মেনু',
          shortDesc: 'ওয়েবসাইট হেডারের মূল মেনু আইটেম ও লিংক কন্ট্রোল',
          icon: Menu,
          badge: currentMenuItems.length,
          badgeColor: 'bg-slate-100 text-slate-700',
        },
        {
          id: 'footer',
          label: 'ফুটার ও লিঙ্ক',
          shortDesc: 'ফুটারের গুরুত্বপূর্ণ লিঙ্ক ও কপিরাইট টেক্সট',
          icon: LinkIcon,
          badge: currentFooterLinks.length,
          badgeColor: 'bg-slate-100 text-slate-700',
        },
        {
          id: 'infinityfree',
          label: 'ডাটাবেজ ও Vercel হোস্টিং',
          shortDesc: 'Firebase ক্লাউড ডাটাবেজ, Vercel ফ্রি হোস্টিং ও sgcshibir.bond ডোমেইন গাইড',
          icon: Cloud,
          badge: 'Vercel Ready',
          badgeColor: 'bg-emerald-100 text-emerald-800',
        },
        {
          id: 'security',
          label: 'পাসওয়ার্ড ও ব্যাকআপ',
          shortDesc: 'এডমিন পাসওয়ার্ড পরিবর্তন, ডাটা এক্সপোর্ট ও ইমপোর্ট',
          icon: Lock,
        },
      ],
    },
  ];

  const allMenuItems = menuGroups.flatMap((g) => g.items);
  const currentMenuItem = allMenuItems.find((m) => m.id === activeTab) || allMenuItems[0];
  const currentGroup = menuGroups.find((g) => g.items.some((i) => i.id === activeTab));

  const filteredMenuGroups = menuGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (!menuSearchQuery.trim()) return true;
        const query = menuSearchQuery.toLowerCase().trim();
        return (
          item.label.toLowerCase().includes(query) ||
          item.shortDesc.toLowerCase().includes(query) ||
          group.groupTitle.toLowerCase().includes(query)
        );
      }),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <div className="py-4 sm:py-8 bg-[#faf7f0] min-h-screen">
      <div className="max-w-[1440px] mx-auto px-2.5 sm:px-6">
        {/* Top Header Bar */}
        <div className="bg-white border border-[#dcd4c0] p-3.5 sm:p-6 rounded-lg mb-4 sm:mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4 shadow-xs">
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg bg-[#12432f] text-[#c89b3c] flex items-center justify-center flex-none">
              <Shield className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-base sm:text-2xl font-bold text-[#12432f] leading-tight truncate sm:whitespace-normal">
                শিবির প্রশাসন নিয়ন্ত্রণ কেন্দ্র
              </h1>
              <p className="text-[11px] sm:text-xs text-gray-500 truncate sm:whitespace-normal">
                সান্তাহার সরকারি কলেজ শাখা — ড্যাশবোর্ড ও নোটিশ পোর্টাল
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              onClick={() => onNavigate('home')}
              className="btn btn-outline text-xs py-2 px-3 flex-1 sm:flex-initial flex items-center justify-center gap-1.5 h-9"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>লাইভ সাইট</span>
            </button>
            <button
              onClick={onLogout}
              className="btn text-xs py-2 px-3 bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 flex-1 sm:flex-initial flex items-center justify-center gap-1.5 h-9"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>লগআউট</span>
            </button>
          </div>
        </div>

        {/* Live Notification Bar */}
        {savedSuccess && (
          <div className="mb-4 sm:mb-6 p-3 bg-emerald-100 border border-emerald-300 text-emerald-900 text-sm font-semibold rounded-md flex items-center gap-2 animate-fadeIn">
            <Check className="w-4 h-4 text-emerald-800 flex-none" />
            <span>পরিবর্তনগুলো সফলভাবে সংরক্ষিত হয়েছে! ওয়েবসাইটে সরাসরি আপডেট কার্যকর।</span>
          </div>
        )}

        {/* 2-Column Responsive Dashboard Layout: Left Sidebar Navigation + Right Content Panel */}
        <div className="flex flex-col lg:flex-row gap-5 lg:gap-6 items-start">
              {/* Left Sidebar Navigation List */}
              <aside className="w-full lg:w-72 xl:w-80 flex-none lg:sticky lg:top-4 self-start space-y-3 z-10">
                {/* Mobile Selector / Accordion Toggle */}
                <div className="lg:hidden bg-white border border-[#dcd4c0] p-3 rounded-xl shadow-xs">
                  <button
                    type="button"
                    onClick={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
                    className="w-full flex items-center justify-between p-2.5 rounded-lg bg-[#faf7f0] border border-[#dcd4c0] hover:bg-emerald-50 text-left transition"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-md bg-[#12432f] text-[#c89b3c] flex items-center justify-center flex-none">
                        {React.createElement(currentMenuItem?.icon || Shield, { className: 'w-4 h-4' })}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] text-gray-500 font-medium">বর্তমান সেকশন</div>
                        <div className="text-xs font-bold text-[#12432f] truncate">{currentMenuItem?.label}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#12432f]">
                      <span>{isMobileSidebarOpen ? 'মেনু বন্ধ করুন' : 'সকল মেনু দেখুন'}</span>
                      <ChevronDown className={`w-4 h-4 transition-transform ${isMobileSidebarOpen ? 'rotate-180' : ''}`} />
                    </div>
                  </button>

                  {/* Mobile Quick Dropdown */}
                  <div className="mt-2.5">
                    <select
                      value={activeTab}
                      onChange={(e) => {
                        setActiveTab(e.target.value as any);
                        setIsMobileSidebarOpen(false);
                      }}
                      className="w-full bg-[#faf7f0] border border-[#dcd4c0] text-[#12432f] font-bold text-xs rounded-lg py-2 px-3 appearance-none focus:outline-hidden focus:ring-1 focus:ring-[#12432f]"
                    >
                      {allMenuItems.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.label} {item.badge !== undefined && item.badge !== null ? `(${item.badge})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Left Sidebar Menu Card (Desktop Persistent / Mobile Collapsible) */}
                <div className={`${isMobileSidebarOpen ? 'block' : 'hidden'} lg:block bg-white border border-[#dcd4c0] rounded-xl shadow-xs overflow-hidden transition-all`}>
                  {/* Sidebar Header */}
                  <div className="p-3.5 sm:p-4 bg-gradient-to-br from-[#12432f] to-[#092218] text-white">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-md bg-[#c89b3c]/20 border border-[#c89b3c]/40 flex items-center justify-center text-[#c89b3c]">
                          <Shield className="w-3.5 h-3.5" />
                        </div>
                        <span className="text-xs font-bold tracking-wide text-[#c89b3c]">এডমিন কন্ট্রোল মেনু</span>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-white/90 border border-white/10 font-bold">
                        {allMenuItems.length}টি সেকশন
                      </span>
                    </div>
                    <p className="text-[11px] text-emerald-100/80 leading-snug">
                      বামপাশের তালিকা থেকে সেকশন নির্বাচন করুন
                    </p>
                  </div>

                  {/* Live Search Input */}
                  <div className="p-2.5 border-b border-[#ece6d8] bg-[#faf7f0]/70">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        type="text"
                        value={menuSearchQuery}
                        onChange={(e) => setMenuSearchQuery(e.target.value)}
                        placeholder="মেনু খুঁজুন..."
                        className="w-full pl-8 pr-7 py-1.5 bg-white border border-[#dcd4c0] rounded-lg text-xs text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-[#12432f] focus:border-[#12432f] transition"
                      />
                      {menuSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setMenuSearchQuery('')}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-0.5"
                          title="মুছুন"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Menu Groups List */}
                  <div className="p-2 space-y-3.5 max-h-[calc(100vh-220px)] overflow-y-auto">
                    {filteredMenuGroups.length === 0 ? (
                      <div className="py-6 px-3 text-center text-xs text-gray-500">
                        <p className="font-semibold text-gray-700">কোনো মেনু পাওয়া যায়নি</p>
                        <p className="text-[11px] mt-0.5">"{menuSearchQuery}" দিয়ে কোনো মিল নেই</p>
                        <button
                          type="button"
                          onClick={() => setMenuSearchQuery('')}
                          className="mt-2 text-[11px] text-[#12432f] font-bold underline hover:text-[#c89b3c]"
                        >
                          ফিল্টার মুছুন
                        </button>
                      </div>
                    ) : (
                      filteredMenuGroups.map((group) => (
                        <div key={group.groupKey} className="space-y-1">
                          <div className="px-2 pt-1 pb-0.5 flex items-center justify-between text-[10px] font-bold text-gray-600 uppercase tracking-wider">
                            <span>{group.groupTitle}</span>
                            <span className="text-gray-600 font-bold">{group.items.length}</span>
                          </div>

                          <div className="space-y-0.5">
                            {group.items.map((item) => {
                              const IconComp = item.icon;
                              const isActive = activeTab === item.id;
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => {
                                    setActiveTab(item.id);
                                    setIsMobileSidebarOpen(false);
                                    window.scrollTo({ top: 100, behavior: 'smooth' });
                                  }}
                                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs font-semibold transition-all group ${
                                    isActive
                                      ? 'bg-[#12432f] text-white shadow-xs font-bold ring-1 ring-[#12432f]'
                                      : 'text-gray-700 hover:bg-emerald-50 hover:text-[#12432f]'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div
                                      className={`w-6 h-6 rounded-md flex items-center justify-center flex-none transition-colors ${
                                        isActive
                                          ? 'bg-[#c89b3c] text-[#12432f]'
                                          : 'bg-[#faf7f0] text-[#12432f] border border-[#e8dfcf] group-hover:border-[#12432f]/40'
                                      }`}
                                    >
                                      <IconComp className="w-3.5 h-3.5" />
                                    </div>
                                    <span className="truncate">{item.label}</span>
                                  </div>

                                  <div className="flex items-center gap-1.5 flex-none">
                                    {item.badge !== undefined && item.badge !== null && (
                                      <span
                                        className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                                          isActive
                                            ? 'bg-white/20 text-white'
                                            : item.badgeColor || 'bg-gray-100 text-gray-700'
                                        }`}
                                      >
                                        {item.badge}
                                      </span>
                                    )}
                                    {item.tag && (
                                      <span
                                        className={`text-[9px] px-1 py-0.2 rounded font-bold ${
                                          isActive ? 'bg-amber-400 text-black' : 'bg-amber-100 text-amber-900'
                                        }`}
                                      >
                                        {item.tag}
                                      </span>
                                    )}
                                    <ChevronRight
                                      className={`w-3.5 h-3.5 transition-transform ${
                                        isActive
                                          ? 'text-[#c89b3c] translate-x-0.5'
                                          : 'text-gray-500 group-hover:text-gray-700 group-hover:translate-x-0.5'
                                      }`}
                                    />
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Sidebar Quick Footer */}
                  <div className="p-3 border-t border-[#ece6d8] bg-[#faf7f0] flex items-center justify-between text-[11px] text-gray-500">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                      অ্যাডমিন লাইভ মোড
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigate('home')}
                      className="font-bold text-[#12432f] hover:text-[#c89b3c] flex items-center gap-1 transition-colors"
                    >
                      <Eye className="w-3 h-3" />
                      <span>সাইট দেখুন</span>
                    </button>
                  </div>
                </div>
              </aside>

              {/* Right Main Content Area */}
              <main className="flex-1 min-w-0 w-full space-y-4 sm:space-y-5">
                {/* Active Section Breadcrumb & Header Banner */}
                <div className="bg-white border border-[#dcd4c0] p-3.5 sm:p-5 rounded-xl shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-emerald-50 border border-emerald-200 text-[#12432f] flex items-center justify-center flex-none shadow-2xs">
                      {React.createElement(currentMenuItem?.icon || Shield, { className: 'w-5 h-5 text-[#12432f]' })}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-gray-500">
                        <span>ড্যাশবোর্ড</span>
                        <span>/</span>
                        <span className="text-emerald-800 font-bold">{currentGroup?.groupTitle}</span>
                      </div>
                      <h2 className="text-base sm:text-xl font-bold text-[#12432f] leading-tight truncate">
                        {currentMenuItem?.label}
                      </h2>
                      <p className="text-[11px] sm:text-xs text-gray-500 truncate sm:whitespace-normal mt-0.5">
                        {currentMenuItem?.shortDesc}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-auto flex-none">
                    <div className="hidden md:flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-none" />
                      <span>অটো-সেভ কার্যকর</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('home')}
                      className="btn btn-outline text-xs py-1.5 px-3 flex items-center gap-1.5 h-8.5 rounded-lg"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#c89b3c]" />
                      <span>লাইভ ভিউ</span>
                    </button>
                  </div>
                </div>

        {/* ================= TAB 1: General & SEO ================= */}
        {activeTab === 'general' && (
          <div className="bg-white border border-[#dcd4c0] p-6 rounded-sm space-y-6 shadow-xs">
            {/* Website Theme Customizer */}
            <div className="bg-[#faf7f0] border border-[#dcd4c0] p-5 rounded-sm">
              <div className="flex items-center gap-2 mb-2">
                <Palette className="w-5 h-5 text-[#c89b3c]" />
                <h3 className="text-base font-bold text-[#12432f]">
                  ওয়েবসাইট কালার থিম পরিবর্তন (Site Color Theme)
                </h3>
              </div>
              <p className="text-xs text-gray-600 mb-4">
                ওয়েবসাইটের রূপরেখা ও কালার স্কিম পরিবর্তন করুন। পছন্দের থিমে ক্লিক করার সাথে সাথে পুরো ওয়েবসাইটে রিয়েলটাইম প্রয়োগ হবে।
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {/* Option 1: Classic Green */}
                <button
                  type="button"
                  onClick={() => handleUpdateGeneral('activeTheme', 'classic-green')}
                  className={`p-3 border rounded text-left transition-all relative ${
                    (data.generalSettings.activeTheme || 'classic-green') === 'classic-green'
                      ? 'border-[#12432f] bg-white ring-2 ring-[#12432f]/20 shadow-xs'
                      : 'border-gray-200 bg-white/70 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <span className="w-5 h-5 rounded-full bg-[#12432f] inline-block border border-[#c89b3c]" />
                    <span className="w-5 h-5 rounded-full bg-[#c89b3c] inline-block" />
                  </div>
                  <div className="font-bold text-xs text-[#12432f]">ঐতিহ্যবাহী সবুজ ও সোনালী</div>
                  <div className="text-[11px] text-gray-500">ডিফল্ট ঐতিহাসিক থিম</div>
                  {(data.generalSettings.activeTheme || 'classic-green') === 'classic-green' && (
                    <span className="absolute top-2 right-2 text-xs font-bold text-emerald-800">✓ সক্রিয়</span>
                  )}
                </button>

                {/* Option 2: Monogram Blue */}
                <button
                  type="button"
                  onClick={() => handleUpdateGeneral('activeTheme', 'monogram-blue')}
                  className={`p-3 border rounded text-left transition-all relative ${
                    data.generalSettings.activeTheme === 'monogram-blue'
                      ? 'border-[#0093d8] bg-white ring-2 ring-[#0093d8]/20 shadow-xs'
                      : 'border-gray-200 bg-white/70 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <span className="w-5 h-5 rounded-full bg-[#0093d8] inline-block border border-[#d32f2f]" />
                    <span className="w-5 h-5 rounded-full bg-[#d32f2f] inline-block" />
                  </div>
                  <div className="font-bold text-xs text-[#0093d8]">মনোগ্রাম স্কাই-ব্লু ও রুবি</div>
                  <div className="text-[11px] text-gray-500">ছাত্রশিবির প্রতীকের রঙ</div>
                  {data.generalSettings.activeTheme === 'monogram-blue' && (
                    <span className="absolute top-2 right-2 text-xs font-bold text-[#0093d8]">✓ সক্রিয়</span>
                  )}
                </button>

                {/* Option 3: Emerald Gold */}
                <button
                  type="button"
                  onClick={() => handleUpdateGeneral('activeTheme', 'emerald-gold')}
                  className={`p-3 border rounded text-left transition-all relative ${
                    data.generalSettings.activeTheme === 'emerald-gold'
                      ? 'border-[#059669] bg-white ring-2 ring-[#059669]/20 shadow-xs'
                      : 'border-gray-200 bg-white/70 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <span className="w-5 h-5 rounded-full bg-[#059669] inline-block border border-[#f59e0b]" />
                    <span className="w-5 h-5 rounded-full bg-[#f59e0b] inline-block" />
                  </div>
                  <div className="font-bold text-xs text-[#059669]">পান্না সবুজ ও উজ্জ্বল স্বর্ণালী</div>
                  <div className="text-[11px] text-gray-500">মডার্ন লাইট ভাইব্র্যান্ট</div>
                  {data.generalSettings.activeTheme === 'emerald-gold' && (
                    <span className="absolute top-2 right-2 text-xs font-bold text-[#059669]">✓ সক্রিয়</span>
                  )}
                </button>

                {/* Option 4: Executive Dark */}
                <button
                  type="button"
                  onClick={() => handleUpdateGeneral('activeTheme', 'dark-mode')}
                  className={`p-3 border rounded text-left transition-all relative ${
                    data.generalSettings.activeTheme === 'dark-mode'
                      ? 'border-[#d4a342] bg-gray-900 ring-2 ring-[#d4a342]/30 shadow-xs text-white'
                      : 'border-gray-300 bg-gray-800 text-gray-200 hover:bg-gray-900'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <span className="w-5 h-5 rounded-full bg-[#0b1712] inline-block border border-[#d4a342]" />
                    <span className="w-5 h-5 rounded-full bg-[#d4a342] inline-block" />
                  </div>
                  <div className="font-bold text-xs text-white">ডার্ক মোড (Dark Theme)</div>
                  <div className="text-[11px] text-gray-400">প্রিমিয়াম নাইট ইন্টারফেস</div>
                  {data.generalSettings.activeTheme === 'dark-mode' && (
                    <span className="absolute top-2 right-2 text-xs font-bold text-[#d4a342]">✓ সক্রিয়</span>
                  )}
                </button>
              </div>
            </div>

            <div>
              <h3 className="text-lg font-bold text-[#12432f] mb-1">
                এসইও (Search Engine Optimization) ও মেটা ট্যাগ
              </h3>
              <p className="text-xs text-gray-500">
                গুগলে "Santahar Govt. College" বা "সান্তাহার সরকারি কলেজ" লিখে সার্চ করলে ওয়েবসাইট যেন সবার আগে আসে, সে জন্য প্রয়োজনীয় কিওয়ার্ড ও মেটা ট্যাগ এখানে পরিবর্তন করতে পারেন।
              </p>
            </div>

            <div className="space-y-4 pt-2">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  ওয়েবসাইটের টাইটেল (&lt;title&gt;) *
                </label>
                <input
                  type="text"
                  value={data.generalSettings.siteTitle}
                  onChange={(e) => handleUpdateGeneral('siteTitle', e.target.value)}
                  className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs focus:outline-none focus:border-emerald-800"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  মেটা ডেসক্রিপশন (&lt;meta name="description"&gt;) *
                </label>
                <textarea
                  rows={2}
                  value={data.generalSettings.metaDescription}
                  onChange={(e) => handleUpdateGeneral('metaDescription', e.target.value)}
                  className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs focus:outline-none focus:border-emerald-800"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  এসইও কিওয়ার্ডস (&lt;meta name="keywords"&gt;)
                </label>
                <textarea
                  rows={2}
                  value={data.generalSettings.metaKeywords}
                  onChange={(e) => handleUpdateGeneral('metaKeywords', e.target.value)}
                  className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs focus:outline-none focus:border-emerald-800"
                />
                <span className="text-[11px] text-gray-400 mt-1 block">
                  কমা দিয়ে কিওয়ার্ডগুলো আলাদা করুন। যেমন: Santahar Govt College, সান্তাহার সরকারি কলেজ, Santahar College, sgcshibir.bond
                </span>
              </div>
            </div>

            <div className="border-t border-[#dcd4c0] pt-6">
              <h3 className="text-lg font-bold text-[#12432f] mb-4">
                শাখা পরিচিতি ও ঠিকানা সেটিংস
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    সংগঠনের নাম (বাংলা)
                  </label>
                  <input
                    type="text"
                    value={data.generalSettings.orgNameBn}
                    onChange={(e) => handleUpdateGeneral('orgNameBn', e.target.value)}
                    className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    শাখার নাম
                  </label>
                  <input
                    type="text"
                    value={data.generalSettings.orgBranchBn}
                    onChange={(e) => handleUpdateGeneral('orgBranchBn', e.target.value)}
                    className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-gray-700">
                      যোগাযোগের মোবাইল নম্বর
                    </label>
                    <span className="text-[11px] font-semibold text-emerald-800">
                      {data.generalSettings.hideContactPhone ? '🚫 ওয়েবসাইটে হাইড' : '👁️ দৃশ্যমান'}
                    </span>
                  </div>
                  <input
                    type="text"
                    value={data.generalSettings.contactPhone}
                    onChange={(e) => handleUpdateGeneral('contactPhone', e.target.value)}
                    placeholder="উদা: +880 1712-345678"
                    className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    ইমেইল ঠিকানা
                  </label>
                  <input
                    type="text"
                    value={data.generalSettings.contactEmail}
                    onChange={(e) => handleUpdateGeneral('contactEmail', e.target.value)}
                    className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs"
                  />
                </div>

                {/* ফোন নম্বর হাইড / প্রাইভেসী সেটিংস বক্স */}
                <div className="sm:col-span-2 bg-[#fcfdfc] border border-amber-300 rounded-md p-4 space-y-3 shadow-2xs">
                  <div className="flex items-center justify-between flex-wrap gap-2 border-b border-amber-200 pb-2">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-full bg-amber-100 text-amber-900">
                        {data.generalSettings.hideContactPhone ? (
                          <PhoneOff className="w-4 h-4 text-red-600" />
                        ) : (
                          <Phone className="w-4 h-4 text-emerald-800" />
                        )}
                      </div>
                      <div>
                        <h4 className="text-xs sm:text-sm font-bold text-gray-800">
                          ওয়েবসাইট থেকে ফোন নম্বর হাইড / গোপন করার অপশন (Phone Privacy)
                        </h4>
                        <p className="text-[11px] text-gray-500">
                          ভিজিটরদের থেকে মোবাইল নম্বর গোপন রাখতে নিচের অপশনগুলো নির্বাচন করুন
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-full border ${
                        data.generalSettings.hideContactPhone
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      }`}
                    >
                      {data.generalSettings.hideContactPhone
                        ? '🔒 ফোন নম্বর হাইড করা আছে'
                        : '🌐 ফোন নম্বর দৃশ্যমান'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <label className="flex items-start gap-2.5 p-3 rounded-md bg-white border border-[#dcd4c0] hover:border-amber-400 cursor-pointer transition-colors shadow-2xs">
                      <input
                        type="checkbox"
                        checked={!!data.generalSettings.hideContactPhone}
                        onChange={(e) => handleUpdateGeneral('hideContactPhone', e.target.checked)}
                        className="w-4 h-4 mt-0.5 text-emerald-800 border-gray-300 rounded focus:ring-emerald-700 cursor-pointer"
                      />
                      <div>
                        <span className="text-xs sm:text-sm font-bold text-gray-800 block">
                          যোগাযোগের মূল ফোন নম্বর হাইড রাখুন
                        </span>
                        <span className="text-[11px] text-gray-500 block mt-0.5">
                          ফুটার এবং যোগাযোগ পেজ থেকে হেল্পলাইন/হটলাইন নম্বরটি প্রদর্শিত হবে না।
                        </span>
                      </div>
                    </label>

                    <label className="flex items-start gap-2.5 p-3 rounded-md bg-white border border-[#dcd4c0] hover:border-amber-400 cursor-pointer transition-colors shadow-2xs">
                      <input
                        type="checkbox"
                        checked={!!data.generalSettings.hideCommitteePhone}
                        onChange={(e) => handleUpdateGeneral('hideCommitteePhone', e.target.checked)}
                        className="w-4 h-4 mt-0.5 text-emerald-800 border-gray-300 rounded focus:ring-emerald-700 cursor-pointer"
                      />
                      <div>
                        <span className="text-xs sm:text-sm font-bold text-gray-800 block">
                          দায়িত্বশীলদের ফোন নম্বরও হাইড রাখুন
                        </span>
                        <span className="text-[11px] text-gray-500 block mt-0.5">
                          সাংগঠনিক কাঠামো ও দায়িত্বশীল তালিকায় কোনো নেতার ফোন নম্বর দেখাবে না।
                        </span>
                      </div>
                    </label>
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    শাখা কার্যালয়ের ঠিকানা
                  </label>
                  <input
                    type="text"
                    value={data.generalSettings.contactAddress}
                    onChange={(e) => handleUpdateGeneral('contactAddress', e.target.value)}
                    className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    ফুটার কপিরাইট বার্তা (Footer Copyright)
                  </label>
                  <input
                    type="text"
                    value={data.generalSettings.footerCopyright || ''}
                    onChange={(e) => handleUpdateGeneral('footerCopyright', e.target.value)}
                    placeholder="© ২০২৬ বাংলাদেশ ইসলামী ছাত্রশিবির, সান্তাহার সরকারি কলেজ শাখা — সর্বস্বত্ব সংরক্ষিত"
                    className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs"
                  />
                </div>
              </div>
            </div>

            {/* College Information & Official Notice Links */}
            <div className="border-t border-[#dcd4c0] pt-6">
              <h3 className="text-lg font-bold text-[#12432f] mb-4">
                কলেজ পরিচিতি ও অফিসিয়াল নোটিশ সোর্স
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    কলেজের পূর্ণ নাম (বাংলা)
                  </label>
                  <input
                    type="text"
                    value={data.generalSettings.collegeNameBn || 'সান্তাহার সরকারি কলেজ'}
                    onChange={(e) => handleUpdateGeneral('collegeNameBn', e.target.value)}
                    className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    কলেজের নাম (ইংরেজি)
                  </label>
                  <input
                    type="text"
                    value={data.generalSettings.collegeNameEn || 'Santahar Govt. College'}
                    onChange={(e) => handleUpdateGeneral('collegeNameEn', e.target.value)}
                    className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    স্থাপিত বিবরণ (Est. Year Text)
                  </label>
                  <input
                    type="text"
                    value={data.generalSettings.establishedText || 'স্থাপিত: ১৯৬৭ খ্রি.'}
                    onChange={(e) => handleUpdateGeneral('establishedText', e.target.value)}
                    className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    কলেজের অফিসিয়াল নোটিশ বোর্ড লিংক
                  </label>
                  <input
                    type="text"
                    value={data.generalSettings.collegeOfficialNoticeSource || ''}
                    onChange={(e) => handleUpdateGeneral('collegeOfficialNoticeSource', e.target.value)}
                    placeholder="http://santahargovtcollege.edu.bd/notice"
                    className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs"
                  />
                </div>
              </div>
            </div>

            {/* Social Media Links */}
            <div className="border-t border-[#dcd4c0] pt-6">
              <h3 className="text-lg font-bold text-[#12432f] mb-4">
                সামাজিক যোগাযোগ মাধ্যম ও অফিসিয়াল লিংকসমূহ
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    ফেসবুক পেইজ / গ্রুপ লিংক (Facebook)
                  </label>
                  <input
                    type="text"
                    value={data.generalSettings.facebookUrl || ''}
                    onChange={(e) => handleUpdateGeneral('facebookUrl', e.target.value)}
                    placeholder="https://facebook.com/..."
                    className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    টেলিগ্রাম চ্যানেল / গ্রুপ (Telegram)
                  </label>
                  <input
                    type="text"
                    value={data.generalSettings.telegramUrl || ''}
                    onChange={(e) => handleUpdateGeneral('telegramUrl', e.target.value)}
                    placeholder="https://t.me/..."
                    className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    ইউটিউব চ্যানেল (YouTube)
                  </label>
                  <input
                    type="text"
                    value={data.generalSettings.youtubeUrl || ''}
                    onChange={(e) => handleUpdateGeneral('youtubeUrl', e.target.value)}
                    placeholder="https://youtube.com/@..."
                    className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs"
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-[#dcd4c0] pt-6">
              <h3 className="text-lg font-bold text-[#12432f] mb-2">
                কাজ চলমান নোটিশ বার (Construction Bar)
              </h3>
              <div className="flex items-center gap-3 mb-3">
                <input
                  type="checkbox"
                  id="toggleConstruction"
                  checked={data.generalSettings.showConstructionBar}
                  onChange={(e) => handleUpdateGeneral('showConstructionBar', e.target.checked)}
                  className="w-4 h-4 text-emerald-800 rounded focus:ring-emerald-800"
                />
                <label htmlFor="toggleConstruction" className="text-xs font-bold text-gray-700">
                  ওয়েবসাইটের শীর্ষে কাজ চলমান বার প্রদর্শন করুন
                </label>
              </div>
              <input
                type="text"
                value={data.generalSettings.constructionBarText}
                onChange={(e) => handleUpdateGeneral('constructionBarText', e.target.value)}
                className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs"
              />
            </div>

            {/* Mission & Objectives Editor */}
            <div className="border-t border-[#dcd4c0] pt-6 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h3 className="text-lg font-bold text-[#12432f]">
                    ছাত্রশিবিরের লক্ষ্য-উদ্দেশ্য সেটিংস (Mission & Objectives)
                  </h3>
                  <p className="text-xs text-gray-500">
                    হোমপেজ ও লক্ষ্য-কর্মসূচি পেজে প্রদর্শিত লক্ষ্য-উদ্দেশ্য এখান থেকে সম্পাদনা করতে পারবেন
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const updated = {
                      ...data,
                      missionSection: {
                        ...data.missionSection,
                        title: 'ছাত্রশিবিরের লক্ষ্য-উদ্দেশ্য',
                        description:
                          'ছাত্রশিবিরের লক্ষ্য-উদ্দেশ্য হলো আল্লাহ প্রদত্ত ও রাসূল (স) প্রদর্শিত বিধান অনুযায়ী মানুষের সার্বিক জীবনের পুনর্বিন্যাস সাধন করে আল্লাহর সন্তুষ্টি অর্জন।',
                      },
                    };
                    onDataChange(updated);
                    saveSiteData(updated);
                    setSavedSuccess(true);
                    setTimeout(() => setSavedSuccess(false), 2500);
                  }}
                  className="px-3 py-1.5 bg-emerald-50 text-emerald-800 border border-emerald-300 hover:bg-emerald-100 rounded text-xs font-bold transition-colors"
                >
                  অফিসিয়াল টেক্সট সেট করুন
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  লক্ষ্য-উদ্দেশ্য শিরোনাম (Title)
                </label>
                <input
                  type="text"
                  value={data.missionSection?.title || 'ছাত্রশিবিরের লক্ষ্য-উদ্দেশ্য'}
                  onChange={(e) => {
                    const updated = {
                      ...data,
                      missionSection: {
                        ...data.missionSection,
                        title: e.target.value,
                      },
                    };
                    onDataChange(updated);
                    saveSiteData(updated);
                  }}
                  className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs font-bold text-[#12432f] bg-white focus:outline-none focus:border-[#12432f]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  লক্ষ্য-উদ্দেশ্য বিস্তারিত বিবরণ (Description)
                </label>
                <textarea
                  rows={3}
                  value={
                    data.missionSection?.description ||
                    'ছাত্রশিবিরের লক্ষ্য-উদ্দেশ্য হলো আল্লাহ প্রদত্ত ও রাসূল (স) প্রদর্শিত বিধান অনুযায়ী মানুষের সার্বিক জীবনের পুনর্বিন্যাস সাধন করে আল্লাহর সন্তুষ্টি অর্জন।'
                  }
                  onChange={(e) => {
                    const updated = {
                      ...data,
                      missionSection: {
                        ...data.missionSection,
                        description: e.target.value,
                      },
                    };
                    onDataChange(updated);
                    saveSiteData(updated);
                  }}
                  className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs font-medium text-gray-800 bg-white focus:outline-none focus:border-[#12432f] leading-relaxed"
                />
              </div>
            </div>

            {/* 5-Dofa Programs Editor */}
            <div className="border-t border-[#dcd4c0] pt-6 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h3 className="text-lg font-bold text-[#12432f]">
                    বাংলাদেশ ইসলামী ছাত্রশিবিরের ৫ দফা কর্মসূচি (5-Point Program)
                  </h3>
                  <p className="text-xs text-gray-500">
                    হোমপেজ ও লক্ষ্য-কর্মসূচি পেজে প্রদর্শিত ৫টি দফার বিবরণ এখান থেকে সম্পাদনা করতে পারবেন
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const updated = {
                      ...data,
                      missionSection: {
                        ...data.missionSection,
                        programs: initialSiteData.missionSection.programs,
                      },
                    };
                    onDataChange(updated);
                    saveSiteData(updated);
                    setSavedSuccess(true);
                    setTimeout(() => setSavedSuccess(false), 2500);
                  }}
                  className="px-3 py-1.5 bg-emerald-50 text-emerald-800 border border-emerald-300 hover:bg-emerald-100 rounded text-xs font-bold transition-colors cursor-pointer"
                >
                  অফিসিয়াল ৫ দফা টেক্সটে রিসেট করুন
                </button>
              </div>

              <div className="space-y-4">
                {(data.missionSection?.programs || initialSiteData.missionSection.programs).map((prog, pIdx) => (
                  <div
                    key={prog.id || pIdx}
                    className="p-3.5 bg-[#faf7f0] border border-[#dcd4c0] rounded-xs space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#12432f] px-2 py-0.5 bg-emerald-100 rounded">
                        দফা ০{pIdx + 1}
                      </span>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-700 mb-1">
                        দফার নাম (Title)
                      </label>
                      <input
                        type="text"
                        value={prog.name}
                        onChange={(e) => {
                          const currentProgs = data.missionSection?.programs
                            ? [...data.missionSection.programs]
                            : [...initialSiteData.missionSection.programs];
                          currentProgs[pIdx] = { ...currentProgs[pIdx], name: e.target.value };
                          const updated = {
                            ...data,
                            missionSection: {
                              ...data.missionSection,
                              programs: currentProgs,
                            },
                          };
                          onDataChange(updated);
                          saveSiteData(updated);
                        }}
                        className="w-full px-2.5 py-1.5 border border-[#dcd4c0] text-xs font-bold text-[#12432f] bg-white rounded-xs focus:outline-none focus:border-[#12432f]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-700 mb-1">
                        হোমপেজ কার্ডের সংক্ষিপ্ত রূপ (Summary)
                      </label>
                      <input
                        type="text"
                        value={prog.summary || ''}
                        onChange={(e) => {
                          const currentProgs = data.missionSection?.programs
                            ? [...data.missionSection.programs]
                            : [...initialSiteData.missionSection.programs];
                          currentProgs[pIdx] = { ...currentProgs[pIdx], summary: e.target.value };
                          const updated = {
                            ...data,
                            missionSection: {
                              ...data.missionSection,
                              programs: currentProgs,
                            },
                          };
                          onDataChange(updated);
                          saveSiteData(updated);
                        }}
                        className="w-full px-2.5 py-1.5 border border-[#dcd4c0] text-xs text-gray-800 bg-white rounded-xs focus:outline-none focus:border-[#12432f]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-700 mb-1">
                        মূল কর্মসূচি বিবরণ (Details)
                      </label>
                      <textarea
                        rows={2}
                        value={prog.details}
                        onChange={(e) => {
                          const currentProgs = data.missionSection?.programs
                            ? [...data.missionSection.programs]
                            : [...initialSiteData.missionSection.programs];
                          currentProgs[pIdx] = { ...currentProgs[pIdx], details: e.target.value };
                          const updated = {
                            ...data,
                            missionSection: {
                              ...data.missionSection,
                              programs: currentProgs,
                            },
                          };
                          onDataChange(updated);
                          saveSiteData(updated);
                        }}
                        className="w-full px-2.5 py-1.5 border border-[#dcd4c0] text-xs text-gray-800 bg-white rounded-xs leading-relaxed focus:outline-none focus:border-[#12432f]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB: Website Theme (Admin Exclusive) ================= */}
        {activeTab === 'theme' && (
          <div className="bg-white border border-[#dcd4c0] p-6 rounded-sm space-y-6 shadow-xs">
            {/* Header & Admin Notice */}
            <div className="border-b border-[#dcd4c0] pb-4">
              <div className="flex items-center gap-2.5 mb-2">
                <div className="p-2 bg-emerald-100/70 text-emerald-800 rounded-sm">
                  <Palette className="w-6 h-6 text-[#c89b3c]" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-[#12432f]">
                    ওয়েবসাইট কালার থিম নিয়ন্ত্রণ (Website Theme Settings)
                  </h3>
                  <p className="text-xs text-gray-500">
                    পুরো ওয়েবসাইটের সামগ্রিক রূপরেখা ও রঙের প্যালেট শুধুমাত্র প্রশাসন এখান থেকে নিয়ন্ত্রণ করতে পারবে।
                  </p>
                </div>
              </div>

              <div className="mt-3 p-3.5 bg-amber-50 border border-amber-200 rounded text-xs text-amber-900 flex items-start gap-2.5">
                <Shield className="w-5 h-5 text-amber-700 flex-none mt-0.5" />
                <div>
                  <span className="font-bold block text-sm text-amber-950 mb-0.5">
                    🔒 অ্যাডমিন-সুরক্ষিত ফিচার
                  </span>
                  সাধারণ দর্শনার্থীদের জন্য থিম পরিবর্তনের অপশন বন্ধ রাখা হয়েছে। অ্যাডমিন প্যানেল থেকে আপনি যে থিমটি বাছাই করবেন, সকল ব্যবহারকারী ও পরিদর্শকের ডিভাইসে পুরো ওয়েবসাইট স্বয়ংক্রিয়ভাবে সেই থিমে প্রদর্শিত হবে।
                </div>
              </div>
            </div>

            {/* Current Active Theme Highlight */}
            <div className="p-4 rounded-sm bg-[#faf7f0] border border-[#dcd4c0] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-gray-700">বর্তমান সক্রিয় থিম:</span>
                <span className="px-3 py-1 rounded bg-[#12432f] text-white text-xs font-bold flex items-center gap-1.5 shadow-2xs">
                  <Check className="w-3.5 h-3.5 text-[#c89b3c]" />
                  {data.generalSettings.activeTheme === 'monogram-blue'
                    ? 'মনোগ্রাম স্কাই-ব্লু ও রুবি'
                    : data.generalSettings.activeTheme === 'emerald-gold'
                    ? 'পান্না সবুজ ও উজ্জ্বল স্বর্ণালী'
                    : data.generalSettings.activeTheme === 'dark-mode'
                    ? 'ডার্ক মোড (Night Mode)'
                    : 'ঐতিহ্যবাহী সবুজ ও সোনালী (ডিফল্ট)'}
                </span>
              </div>
              <div className="text-xs text-gray-500">
                যেকোনো কার্ডে ক্লিক করে অবিলম্বে পুরো ওয়েবসাইটের রঙ পরিবর্তন করুন
              </div>
            </div>

            {/* Theme Selection Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Theme 1: Classic Green */}
              <div
                className={`border-2 rounded-sm p-5 transition-all relative flex flex-col justify-between ${
                  (data.generalSettings.activeTheme || 'classic-green') === 'classic-green'
                    ? 'border-[#12432f] bg-[#f0f5f2] ring-2 ring-[#12432f]/20 shadow-md'
                    : 'border-[#dcd4c0] bg-white hover:border-[#12432f]/40 hover:shadow-xs'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-[#12432f] border-2 border-[#c89b3c] shadow-2xs" />
                      <span className="w-6 h-6 rounded-full bg-[#c89b3c] shadow-2xs" />
                      <span className="w-6 h-6 rounded-full bg-[#faf7f0] border border-gray-300 shadow-2xs" />
                    </div>
                    {(data.generalSettings.activeTheme || 'classic-green') === 'classic-green' ? (
                      <span className="px-2.5 py-1 rounded bg-emerald-800 text-white text-xs font-bold flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> সক্রিয়
                      </span>
                    ) : (
                      <span className="text-[11px] font-bold text-gray-400 bg-gray-100 px-2 py-0.5 rounded">
                        ঐতিহাসিক
                      </span>
                    )}
                  </div>
                  <h4 className="text-base font-bold text-[#12432f] mb-1">
                    ঐতিহ্যবাহী সবুজ ও সোনালী (Classic Green & Gold)
                  </h4>
                  <p className="text-xs text-gray-600 mb-4 leading-relaxed">
                    বাংলাদেশ ইসলামী ছাত্রশিবিরের ঐতিহাসিক প্রাতিষ্ঠানিক রূপরেখা। বন-সবুজ হেডার, সোনালী অ্যাকসেন্ট ও অফ-হোয়াইট ব্যাকগ্রাউন্ডের চমৎকার সমন্বয়।
                  </p>

                  <div className="p-3 bg-[#faf7f0] border border-[#dcd4c0] rounded text-xs space-y-1.5 mb-4">
                    <div className="text-[11px] font-bold text-gray-500">কালার প্যালেট:</div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="w-3 h-3 rounded-full bg-[#12432f]" /> হেডার ও প্রাইমারি: #12432f
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="w-3 h-3 rounded-full bg-[#c89b3c]" /> সোনালী হাইলাইট: #c89b3c
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="w-3 h-3 rounded-full bg-[#faf7f0] border border-gray-300" /> ব্যাকগ্রাউন্ড পেপার: #faf7f0
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleUpdateGeneral('activeTheme', 'classic-green')}
                  className={`w-full py-2.5 px-4 rounded text-xs sm:text-sm font-bold transition-colors flex items-center justify-center gap-2 ${
                    (data.generalSettings.activeTheme || 'classic-green') === 'classic-green'
                      ? 'bg-[#12432f] text-white cursor-default'
                      : 'bg-white border border-[#12432f] text-[#12432f] hover:bg-[#12432f] hover:text-white'
                  }`}
                >
                  {(data.generalSettings.activeTheme || 'classic-green') === 'classic-green' ? (
                    <>
                      <Check className="w-4 h-4 text-[#c89b3c]" />
                      <span>এই থিমটি বর্তমানে কার্যকর</span>
                    </>
                  ) : (
                    <span>এই থিমটি নির্বাচন করুন</span>
                  )}
                </button>
              </div>

              {/* Theme 2: Monogram Sky-Blue */}
              <div
                className={`border-2 rounded-sm p-5 transition-all relative flex flex-col justify-between ${
                  data.generalSettings.activeTheme === 'monogram-blue'
                    ? 'border-[#0093d8] bg-[#f0f9ff] ring-2 ring-[#0093d8]/20 shadow-md'
                    : 'border-[#dcd4c0] bg-white hover:border-[#0093d8]/40 hover:shadow-xs'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-[#0093d8] border-2 border-[#d32f2f] shadow-2xs" />
                      <span className="w-6 h-6 rounded-full bg-[#d32f2f] shadow-2xs" />
                      <span className="w-6 h-6 rounded-full bg-[#f7fbfe] border border-gray-300 shadow-2xs" />
                    </div>
                    {data.generalSettings.activeTheme === 'monogram-blue' ? (
                      <span className="px-2.5 py-1 rounded bg-[#0093d8] text-white text-xs font-bold flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> সক্রিয়
                      </span>
                    ) : (
                      <span className="text-[11px] font-bold text-gray-400 bg-gray-100 px-2 py-0.5 rounded">
                        মনোগ্রাম রূপরেখা
                      </span>
                    )}
                  </div>
                  <h4 className="text-base font-bold text-[#0093d8] mb-1">
                    মনোগ্রাম স্কাই-ব্লু ও রুবি (Monogram Sky-Blue & Ruby)
                  </h4>
                  <p className="text-xs text-gray-600 mb-4 leading-relaxed">
                    বাংলাদেশ ইসলামী ছাত্রশিবিরের মনোগ্রাম ও প্রতীকের অনুকরণে আকাশী নীল ও রুবি লালের উদ্দীপনাময় সমন্বয়। আধুনিক তরুণ শিক্ষার্থীদের দৃষ্টি আকর্ষণ করে।
                  </p>

                  <div className="p-3 bg-[#f7fbfe] border border-[#cce4f5] rounded text-xs space-y-1.5 mb-4">
                    <div className="text-[11px] font-bold text-gray-500">কালার প্যালেট:</div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="w-3 h-3 rounded-full bg-[#0093d8]" /> মনোগ্রাম স্কাই ব্লু: #0093d8
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="w-3 h-3 rounded-full bg-[#d32f2f]" /> রুবি রেড অ্যাকসেন্ট: #d32f2f
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="w-3 h-3 rounded-full bg-[#f7fbfe] border border-gray-300" /> আইস পেপার: #f7fbfe
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleUpdateGeneral('activeTheme', 'monogram-blue')}
                  className={`w-full py-2.5 px-4 rounded text-xs sm:text-sm font-bold transition-colors flex items-center justify-center gap-2 ${
                    data.generalSettings.activeTheme === 'monogram-blue'
                      ? 'bg-[#0093d8] text-white cursor-default'
                      : 'bg-white border border-[#0093d8] text-[#0093d8] hover:bg-[#0093d8] hover:text-white'
                  }`}
                >
                  {data.generalSettings.activeTheme === 'monogram-blue' ? (
                    <>
                      <Check className="w-4 h-4 text-white" />
                      <span>এই থিমটি বর্তমানে কার্যকর</span>
                    </>
                  ) : (
                    <span>এই থিমটি নির্বাচন করুন</span>
                  )}
                </button>
              </div>

              {/* Theme 3: Emerald & Vibrant Gold */}
              <div
                className={`border-2 rounded-sm p-5 transition-all relative flex flex-col justify-between ${
                  data.generalSettings.activeTheme === 'emerald-gold'
                    ? 'border-[#059669] bg-[#ecfdf5] ring-2 ring-[#059669]/20 shadow-md'
                    : 'border-[#dcd4c0] bg-white hover:border-[#059669]/40 hover:shadow-xs'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-[#059669] border-2 border-[#f59e0b] shadow-2xs" />
                      <span className="w-6 h-6 rounded-full bg-[#f59e0b] shadow-2xs" />
                      <span className="w-6 h-6 rounded-full bg-[#f9fbf9] border border-gray-300 shadow-2xs" />
                    </div>
                    {data.generalSettings.activeTheme === 'emerald-gold' ? (
                      <span className="px-2.5 py-1 rounded bg-[#059669] text-white text-xs font-bold flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> সক্রিয়
                      </span>
                    ) : (
                      <span className="text-[11px] font-bold text-gray-400 bg-gray-100 px-2 py-0.5 rounded">
                        প্রাণবন্ত লাইট
                      </span>
                    )}
                  </div>
                  <h4 className="text-base font-bold text-[#059669] mb-1">
                    পান্না সবুজ ও উজ্জ্বল স্বর্ণালী (Emerald & Vibrant Gold)
                  </h4>
                  <p className="text-xs text-gray-600 mb-4 leading-relaxed">
                    উজ্জ্বল পান্না সবুজ এবং অ্যাম্বার গোল্ড রঙের সংমিশ্রণে অত্যন্ত ফ্রেশ ও ডায়নামিক লুক। যেকোনো পর্দায় চমৎকার স্বচ্ছতা ও পঠনযোগ্যতা নিশ্চিত করে।
                  </p>

                  <div className="p-3 bg-[#f9fbf9] border border-[#d1fae5] rounded text-xs space-y-1.5 mb-4">
                    <div className="text-[11px] font-bold text-gray-500">কালার প্যালেট:</div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="w-3 h-3 rounded-full bg-[#059669]" /> পান্না সবুজ: #059669
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="w-3 h-3 rounded-full bg-[#f59e0b]" /> অ্যাম্বার গোল্ড: #f59e0b
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="w-3 h-3 rounded-full bg-[#f9fbf9] border border-gray-300" /> পুদিনা পেপার: #f9fbf9
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleUpdateGeneral('activeTheme', 'emerald-gold')}
                  className={`w-full py-2.5 px-4 rounded text-xs sm:text-sm font-bold transition-colors flex items-center justify-center gap-2 ${
                    data.generalSettings.activeTheme === 'emerald-gold'
                      ? 'bg-[#059669] text-white cursor-default'
                      : 'bg-white border border-[#059669] text-[#059669] hover:bg-[#059669] hover:text-white'
                  }`}
                >
                  {data.generalSettings.activeTheme === 'emerald-gold' ? (
                    <>
                      <Check className="w-4 h-4 text-white" />
                      <span>এই থিমটি বর্তমানে কার্যকর</span>
                    </>
                  ) : (
                    <span>এই থিমটি নির্বাচন করুন</span>
                  )}
                </button>
              </div>

              {/* Theme 4: Executive Night Dark Mode */}
              <div
                className={`border-2 rounded-sm p-5 transition-all relative flex flex-col justify-between ${
                  data.generalSettings.activeTheme === 'dark-mode'
                    ? 'border-[#d4a342] bg-[#0b1712] text-white ring-2 ring-[#d4a342]/30 shadow-md'
                    : 'border-gray-700 bg-[#121f18] text-gray-200 hover:border-[#d4a342]/50 hover:shadow-xs'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-[#0b1712] border-2 border-[#d4a342] shadow-2xs" />
                      <span className="w-6 h-6 rounded-full bg-[#d4a342] shadow-2xs" />
                      <span className="w-6 h-6 rounded-full bg-[#edf7f1] border border-gray-500 shadow-2xs" />
                    </div>
                    {data.generalSettings.activeTheme === 'dark-mode' ? (
                      <span className="px-2.5 py-1 rounded bg-[#d4a342] text-gray-950 text-xs font-bold flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> সক্রিয়
                      </span>
                    ) : (
                      <span className="text-[11px] font-bold text-gray-300 bg-gray-800 px-2 py-0.5 rounded">
                        নাইট মোড
                      </span>
                    )}
                  </div>
                  <h4 className="text-base font-bold text-[#d4a342] mb-1">
                    ডার্ক মোড / নাইট ইন্টারফেস (Executive Night Mode)
                  </h4>
                  <p className="text-xs text-gray-300 mb-4 leading-relaxed">
                    চোখের সুরক্ষার জন্য তৈরি গাঢ় সবুজ-কালো ক্যানভাস এবং গোল্ডেন হাইলাইট। রাতে মোবাইল বা কম্পিউটারে দীর্ঘক্ষণ ব্যবহারের জন্য অত্যন্ত আরামদায়ক।
                  </p>

                  <div className="p-3 bg-[#05140e] border border-[#22382e] rounded text-xs space-y-1.5 mb-4 text-gray-300">
                    <div className="text-[11px] font-bold text-gray-400">কালার প্যালেট:</div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="w-3 h-3 rounded-full bg-[#0b1712] border border-gray-500" /> ডার্ক ক্যানভাস: #0b1712
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="w-3 h-3 rounded-full bg-[#d4a342]" /> সফট গোল্ডেন: #d4a342
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="w-3 h-3 rounded-full bg-[#edf7f1]" /> নাইট রিডিং টেক্সট: #edf7f1
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleUpdateGeneral('activeTheme', 'dark-mode')}
                  className={`w-full py-2.5 px-4 rounded text-xs sm:text-sm font-bold transition-colors flex items-center justify-center gap-2 ${
                    data.generalSettings.activeTheme === 'dark-mode'
                      ? 'bg-[#d4a342] text-gray-950 cursor-default'
                      : 'bg-transparent border border-[#d4a342] text-[#d4a342] hover:bg-[#d4a342] hover:text-gray-950'
                  }`}
                >
                  {data.generalSettings.activeTheme === 'dark-mode' ? (
                    <>
                      <Check className="w-4 h-4 text-gray-950" />
                      <span>এই থিমটি বর্তমানে কার্যকর</span>
                    </>
                  ) : (
                    <span>এই থিমটি নির্বাচন করুন</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB: Navigation Menu Manager ================= */}
        {activeTab === 'menu' && (
          <div className="bg-white border border-[#dcd4c0] p-6 rounded-sm space-y-6 shadow-xs">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#dcd4c0] pb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-emerald-100/70 text-[#12432f] rounded-sm">
                  <Menu className="w-6 h-6 text-[#c89b3c]" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-[#12432f]">
                    ওয়েবসাইট নেভিগেশন মেনু ব্যবস্থাপনা (Navbar Menu Manager)
                  </h3>
                  <p className="text-xs text-gray-500">
                    ওয়েবসাইটের প্রধান মেনু আইটেমগুলো যোগ, সম্পাদনা, পেজ বা লিঙ্ক পরিবর্তন, আগে-পরে সাজানো ও মুছে ফেলা
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleResetMenuToDefault}
                  className="px-3 py-2 text-xs font-semibold text-gray-600 border border-gray-300 rounded hover:bg-gray-50 flex items-center gap-1.5 transition-colors"
                  title="ডিফল্ট ১০টি মেনু আইটেমে ফিরিয়ে নিন"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-gray-500" />
                  <span>ডিফল্ট মেনু রিস্টোর</span>
                </button>
                <button
                  type="button"
                  onClick={handleStartAddMenu}
                  className="btn btn-gold text-xs py-2 px-3.5 flex items-center gap-1.5 shadow-2xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>নতুন মেনু যুক্ত করুন</span>
                </button>
              </div>
            </div>

            {/* Live Navigation Preview */}
            <div className="p-4 bg-[#faf7f0] border border-[#dcd4c0] rounded-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-[#12432f] flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-[#c89b3c]" />
                  <span>ওয়েবসাইট হেডারে মেনুর লাইভ রূপরেখা (Live Preview):</span>
                </span>
                <span className="text-[11px] text-gray-500">
                  মোট দৃশ্যমান মেনু: {currentMenuItems.filter((m) => m.isVisible !== false).length} টি
                </span>
              </div>
              <div className="bg-[#12432f] rounded p-2 overflow-x-auto">
                <div className="flex items-center gap-1 min-w-max text-xs">
                  {currentMenuItems
                    .filter((m) => m.isVisible !== false)
                    .map((item, idx) => (
                      <span
                        key={item.id}
                        className={`px-2.5 py-1 rounded text-white font-medium flex items-center gap-1 ${
                          idx === 0
                            ? 'bg-[#1a5a3d] text-[#c89b3c] font-bold border border-[#c89b3c]/40'
                            : 'hover:bg-white/10'
                        }`}
                      >
                        {item.label}
                        {item.linkType === 'external' && (
                          <ExternalLink className="w-2.5 h-2.5 opacity-70" />
                        )}
                      </span>
                    ))}
                </div>
              </div>
            </div>

            {/* Add / Edit Menu Form */}
            {isAddingMenu && (
              <form
                onSubmit={handleSaveMenuItem}
                className="p-5 bg-amber-50/50 border-2 border-[#c89b3c] rounded-sm space-y-4 animate-fadeIn"
              >
                <div className="flex items-center justify-between border-b border-amber-200 pb-2">
                  <h4 className="text-base font-bold text-[#12432f] flex items-center gap-2">
                    {editingMenuId ? (
                      <>
                        <Edit2 className="w-4 h-4 text-[#c89b3c]" />
                        <span>মেনু আইটেম সম্পাদনা করুন</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4 text-[#c89b3c]" />
                        <span>নতুন মেনু আইটেম যুক্ত করুন</span>
                      </>
                    )}
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingMenu(false);
                      setEditingMenuId(null);
                    }}
                    className="text-gray-400 hover:text-gray-600 text-sm font-bold"
                  >
                    ✕
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Menu Label */}
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      মেনুর নাম / টাইটেল (Menu Label) *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="যেমন: অনলাইন লাইব্রেরি, আমাদের ক্যাম্পাস"
                      value={menuForm.label || ''}
                      onChange={(e) => setMenuForm({ ...menuForm, label: e.target.value })}
                      className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded bg-white focus:outline-none focus:border-[#12432f]"
                    />
                    <p className="text-[11px] text-gray-500 mt-1">
                      এই নামটি ওয়েবসাইটের নেভিগেশন বারে প্রদর্শিত হবে
                    </p>
                  </div>

                  {/* Link Type Selector */}
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      লিংকের ধরন (Link Type) *
                    </label>
                    <div className="grid grid-cols-2 gap-2 mt-1">
                      <button
                        type="button"
                        onClick={() => setMenuForm({ ...menuForm, linkType: 'page' })}
                        className={`py-2 px-3 text-xs font-bold rounded border text-center transition-all flex items-center justify-center gap-1.5 ${
                          menuForm.linkType !== 'external'
                            ? 'border-[#12432f] bg-[#12432f] text-white shadow-2xs'
                            : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                        }`}
                      >
                        <span>📄 ওয়েবসাইটের পেজ</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setMenuForm({ ...menuForm, linkType: 'external' })}
                        className={`py-2 px-3 text-xs font-bold rounded border text-center transition-all flex items-center justify-center gap-1.5 ${
                          menuForm.linkType === 'external'
                            ? 'border-[#12432f] bg-[#12432f] text-white shadow-2xs'
                            : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                        }`}
                      >
                        <span>🌐 বাহ্যিক লিংক (URL)</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Conditional Destination Input */}
                {menuForm.linkType !== 'external' ? (
                  <div className="bg-white p-3.5 rounded border border-[#dcd4c0]">
                    <label className="block text-xs font-bold text-[#12432f] mb-1.5 flex items-center gap-1.5">
                      <LinkIcon className="w-3.5 h-3.5 text-[#c89b3c]" />
                      <span>কোন পেজে লিংক হবে নির্বাচন করুন (Select Target Page):</span>
                    </label>
                    <select
                      value={menuForm.pageId || 'home'}
                      onChange={(e) => setMenuForm({ ...menuForm, pageId: e.target.value })}
                      className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded bg-white focus:outline-none focus:border-[#12432f]"
                    >
                      {availablePages.map((page) => (
                        <option key={page.id} value={page.id}>
                          {page.name}
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-gray-500 mt-1">
                      ব্যবহারকারী মেনুতে ক্লিক করলে এই পেজটি সরাসরি ওপেন হবে
                    </p>
                  </div>
                ) : (
                  <div className="bg-white p-3.5 rounded border border-[#dcd4c0] space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-[#12432f] mb-1 flex items-center gap-1.5">
                        <ExternalLink className="w-3.5 h-3.5 text-[#c89b3c]" />
                        <span>বাহ্যিক ওয়েবসাইটের লিঙ্ক (External URL) *</span>
                      </label>
                      <input
                        type="url"
                        required={menuForm.linkType === 'external'}
                        placeholder="https://shibir.org.bd অথবা https://facebook.com/..."
                        value={menuForm.externalUrl || ''}
                        onChange={(e) => setMenuForm({ ...menuForm, externalUrl: e.target.value })}
                        className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded bg-white focus:outline-none focus:border-[#12432f]"
                      />
                      <p className="text-[11px] text-gray-500 mt-1">
                        পূর্ণাঙ্গ লিঙ্ক প্রদান করুন (যেমন: https:// দিয়ে শুরু)
                      </p>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="checkbox"
                        id="openInNewTab"
                        checked={!!menuForm.openInNewTab}
                        onChange={(e) =>
                          setMenuForm({ ...menuForm, openInNewTab: e.target.checked })
                        }
                        className="w-4 h-4 text-emerald-800 rounded focus:ring-emerald-800"
                      />
                      <label htmlFor="openInNewTab" className="text-xs font-semibold text-gray-700 cursor-pointer">
                        নতুন ব্রাউজার ট্যাবে লিঙ্কটি খুলুন (Open in New Tab)
                      </label>
                    </div>
                  </div>
                )}

                {/* Visibility Option */}
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="menuIsVisible"
                    checked={menuForm.isVisible !== false}
                    onChange={(e) =>
                      setMenuForm({ ...menuForm, isVisible: e.target.checked })
                    }
                    className="w-4 h-4 text-emerald-800 rounded focus:ring-emerald-800"
                  />
                  <label htmlFor="menuIsVisible" className="text-xs font-semibold text-gray-700 cursor-pointer">
                    এই মেনুটি ওয়েবসাইটের হেডারে প্রদর্শন করুন (Visible)
                  </label>
                </div>

                {/* Form Buttons */}
                <div className="flex items-center gap-2 pt-2 border-t border-amber-200">
                  <button
                    type="submit"
                    className="btn btn-primary text-xs py-2 px-5 flex items-center gap-1.5"
                  >
                    <Check className="w-4 h-4" />
                    <span>{editingMenuId ? 'আপডেট সংরক্ষণ করুন' : 'মেনু যুক্ত করুন'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingMenu(false);
                      setEditingMenuId(null);
                    }}
                    className="px-4 py-2 border border-gray-300 rounded text-xs font-semibold text-gray-700 hover:bg-gray-100 transition-colors"
                  >
                    বাতিল
                  </button>
                </div>
              </form>
            )}

            {/* Menu Items Table / List */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-gray-500 font-bold px-3 py-1">
                <span>মেনুর ক্রম ও বিবরণ (Order & Details)</span>
                <span>অ্যাকশনসমূহ (Actions)</span>
              </div>

              {currentMenuItems.map((item, index) => {
                const isFirst = index === 0;
                const isLast = index === currentMenuItems.length - 1;
                const isItemVisible = item.isVisible !== false;
                const targetPage = availablePages.find((p) => p.id === item.pageId);

                return (
                  <div
                    key={item.id}
                    className={`p-3.5 rounded-sm border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      !isItemVisible
                        ? 'bg-gray-50 border-gray-200 opacity-60'
                        : 'bg-white border-[#dcd4c0] hover:border-emerald-700/40 shadow-2xs'
                    }`}
                  >
                    {/* Left: Order Buttons & Details */}
                    <div className="flex items-center gap-3 flex-wrap sm:flex-nowrap">
                      {/* Reorder Buttons */}
                      <div className="flex items-center gap-1 bg-gray-100 p-1 rounded border border-gray-200">
                        <button
                          type="button"
                          disabled={isFirst}
                          onClick={() => handleMoveMenu(index, 'up')}
                          className={`p-1 rounded transition-colors ${
                            isFirst
                              ? 'text-gray-300 cursor-not-allowed'
                              : 'text-gray-700 hover:bg-white hover:text-emerald-800'
                          }`}
                          title="আগে নিন (উপরে নিন)"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-[11px] font-bold text-gray-500 px-1 min-w-[20px] text-center">
                          #{index + 1}
                        </span>
                        <button
                          type="button"
                          disabled={isLast}
                          onClick={() => handleMoveMenu(index, 'down')}
                          className={`p-1 rounded transition-colors ${
                            isLast
                              ? 'text-gray-300 cursor-not-allowed'
                              : 'text-gray-700 hover:bg-white hover:text-emerald-800'
                          }`}
                          title="পরে নিন (নিচে নিন)"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Menu Label & Badges */}
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-[#12432f]">
                            {item.label}
                          </span>
                          {!isItemVisible && (
                            <span className="px-2 py-0.5 rounded bg-gray-200 text-gray-700 text-[10.5px] font-bold">
                              লুকানো (Hidden)
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 text-xs text-gray-500 mt-0.5 flex-wrap">
                          {item.linkType === 'external' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 text-[11px]">
                              <ExternalLink className="w-3 h-3 text-blue-600" />
                              <span className="truncate max-w-[220px]">
                                {item.externalUrl || 'কোনো URL নেই'}
                              </span>
                              {item.openInNewTab && (
                                <span className="text-[10px] text-blue-600 font-bold ml-1">
                                  (নতুন ট্যাব)
                                </span>
                              )}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-900 border border-emerald-200 text-[11px]">
                              <FileText className="w-3 h-3 text-emerald-700" />
                              <span>পেজ: {targetPage ? targetPage.name : item.pageId || 'হোম'}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right: Actions */}
                    <div className="flex items-center gap-1.5 self-end sm:self-center">
                      {/* Visibility toggle button */}
                      <button
                        type="button"
                        onClick={() => handleToggleMenuVisibility(item.id)}
                        className={`p-1.5 rounded text-xs font-semibold flex items-center gap-1 transition-colors ${
                          isItemVisible
                            ? 'text-emerald-700 hover:bg-emerald-50'
                            : 'text-gray-400 hover:bg-gray-200'
                        }`}
                        title={isItemVisible ? 'মেনুটি লুকান' : 'মেনুটি দৃশ্যমান করুন'}
                      >
                        {isItemVisible ? (
                          <Eye className="w-4 h-4" />
                        ) : (
                          <EyeOff className="w-4 h-4" />
                        )}
                      </button>

                      {/* Edit button */}
                      <button
                        type="button"
                        onClick={() => handleStartEditMenu(item)}
                        className="px-2.5 py-1.5 rounded border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-100 flex items-center gap-1 transition-colors"
                      >
                        <Edit2 className="w-3.5 h-3.5 text-gray-500" />
                        <span>এডিট</span>
                      </button>

                      {/* Delete button */}
                      <button
                        type="button"
                        onClick={() => handleDeleteMenuItem(item.id)}
                        className="px-2.5 py-1.5 rounded border border-red-200 text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center gap-1 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>ডিলিট</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ================= TAB: Footer Links Manager ================= */}
        {activeTab === 'footer' && (
          <div className="bg-white border border-[#dcd4c0] p-4 sm:p-6 rounded-sm space-y-6 shadow-xs">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#dcd4c0] pb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-emerald-100/70 text-[#12432f] rounded-sm">
                  <LinkIcon className="w-6 h-6 text-[#c89b3c]" />
                </div>
                <div>
                  <h3 className="text-lg sm:text-xl font-bold text-[#12432f]">
                    ওয়েবসাইট ফুটার লিঙ্ক ব্যবস্থাপনা (Footer Links Manager)
                  </h3>
                  <p className="text-xs text-gray-500">
                    ওয়েবসাইটের ফুটারে থাকা "গুরুত্বপূর্ণ লিঙ্ক" ও "সদস্য সেবা ও পোর্টাল" কলামের লিঙ্কসমূহ যোগ, সম্পাদনা, পেজ বা বাহ্যিক URL নির্ধারণ, আগে-পরে সাজানো ও মুছে ফেলা
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleResetFooterLinksToDefault}
                  className="px-3 py-2 text-xs font-semibold text-gray-600 border border-gray-300 rounded hover:bg-gray-50 flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="ডিফল্ট ফুটার লিঙ্কগুলোতে ফিরিয়ে নিন"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-gray-500" />
                  <span>ডিফল্ট লিঙ্ক রিস্টোর</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStartAddFooterLink('quick')}
                  className="btn btn-gold text-xs py-2 px-3.5 flex items-center gap-1.5 shadow-2xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>নতুন ফুটার লিঙ্ক যুক্ত করুন</span>
                </button>
              </div>
            </div>

            {/* Live Footer Links Preview */}
            <div className="p-4 bg-[#faf7f0] border border-[#dcd4c0] rounded-sm">
              <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
                <span className="text-xs font-bold text-[#12432f] flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-[#c89b3c]" />
                  <span>ওয়েবসাইট ফুটারে লিঙ্কগুলোর লাইভ রূপরেখা (Footer Live Preview):</span>
                </span>
                <span className="text-[11px] text-gray-500 font-medium">
                  মোট দৃশ্যমান লিঙ্ক: {currentFooterLinks.filter((l) => l.isVisible !== false).length} টি
                </span>
              </div>
              <div className="bg-[#0c2a1f] text-[#cfd9d2] p-4 rounded-md border border-[#c89b3c]/40 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                {/* Preview Col 1: Important Links */}
                <div>
                  <h6 className="text-white font-bold pb-1 mb-2 border-b border-white/10 flex items-center justify-between">
                    <span>কলাম ২: গুরুত্বপূর্ণ লিঙ্ক</span>
                    <span className="text-[10px] text-[#c89b3c]">
                      ({currentFooterLinks.filter((l) => l.column !== 'services' && l.isVisible !== false).length} টি)
                    </span>
                  </h6>
                  <ul className="space-y-1.5 text-[#c0cdc5]">
                    {currentFooterLinks
                      .filter((l) => l.column !== 'services' && l.isVisible !== false)
                      .map((l) => (
                        <li key={l.id} className="flex items-center gap-1 truncate">
                          <span className="text-[#c89b3c]">›</span>
                          <span className="truncate">{l.label}</span>
                          {l.linkType === 'external' && <ExternalLink className="w-2.5 h-2.5 opacity-60 ml-0.5" />}
                        </li>
                      ))}
                    {currentFooterLinks.filter((l) => l.column !== 'services' && l.isVisible !== false).length === 0 && (
                      <li className="text-gray-400 italic">কোনো দৃশ্যমান লিঙ্ক নেই</li>
                    )}
                  </ul>
                </div>

                {/* Preview Col 2: Member Services */}
                <div>
                  <h6 className="text-white font-bold pb-1 mb-2 border-b border-white/10 flex items-center justify-between">
                    <span>কলাম ৩: সদস্য সেবা ও পোর্টাল</span>
                    <span className="text-[10px] text-[#c89b3c]">
                      ({currentFooterLinks.filter((l) => l.column === 'services' && l.isVisible !== false).length} টি)
                    </span>
                  </h6>
                  <ul className="space-y-1.5 text-[#c0cdc5]">
                    {currentFooterLinks
                      .filter((l) => l.column === 'services' && l.isVisible !== false)
                      .map((l) => (
                        <li key={l.id} className="flex items-center gap-1 truncate">
                          <span className="text-[#c89b3c]">›</span>
                          <span className="truncate">{l.label}</span>
                          {l.linkType === 'external' && <ExternalLink className="w-2.5 h-2.5 opacity-60 ml-0.5" />}
                        </li>
                      ))}
                    {currentFooterLinks.filter((l) => l.column === 'services' && l.isVisible !== false).length === 0 && (
                      <li className="text-gray-400 italic">কোনো দৃশ্যমান লিঙ্ক নেই</li>
                    )}
                  </ul>
                </div>
              </div>
            </div>

            {/* Add / Edit Footer Link Form */}
            {isAddingFooterLink && (
              <form
                onSubmit={handleSaveFooterLink}
                className="p-4 sm:p-5 bg-amber-50/50 border-2 border-[#c89b3c] rounded-md space-y-4 animate-fadeIn"
              >
                <div className="flex items-center justify-between border-b border-amber-200 pb-2">
                  <h4 className="text-base font-bold text-[#12432f] flex items-center gap-2">
                    {editingFooterLinkId ? (
                      <>
                        <Edit2 className="w-4 h-4 text-[#c89b3c]" />
                        <span>ফুটার লিঙ্ক সম্পাদনা করুন</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4 text-[#c89b3c]" />
                        <span>নতুন ফুটার লিঙ্ক যুক্ত করুন</span>
                      </>
                    )}
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingFooterLink(false);
                      setEditingFooterLinkId(null);
                    }}
                    className="text-gray-400 hover:text-gray-600 text-sm font-bold p-1 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Footer Column Select */}
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      ফুটার কলাম নির্বাচন করুন *
                    </label>
                    <select
                      value={footerLinkForm.column || 'quick'}
                      onChange={(e) =>
                        setFooterLinkForm({
                          ...footerLinkForm,
                          column: e.target.value as 'quick' | 'services',
                        })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded bg-white text-sm focus:ring-2 focus:ring-[#12432f] focus:outline-hidden font-medium"
                    >
                      <option value="quick">📌 কলাম ২: গুরুত্বপূর্ণ লিঙ্ক (Quick Links)</option>
                      <option value="services">🕌 কলাম ৩: সদস্য সেবা ও পোর্টাল (Services & Portal)</option>
                    </select>
                  </div>

                  {/* Link Label */}
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      লিঙ্কের নাম / টাইটেল *
                    </label>
                    <input
                      type="text"
                      required
                      value={footerLinkForm.label || ''}
                      onChange={(e) =>
                        setFooterLinkForm({ ...footerLinkForm, label: e.target.value })
                      }
                      placeholder="যেমন: কলেজ নোটিশ বোর্ড বা জাতীয় বিশ্ববিদ্যালয়"
                      className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-[#12432f] focus:outline-hidden bg-white"
                    />
                  </div>
                </div>

                {/* Link Type Radio */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1.5">
                    লিঙ্কের গন্তব্য ধরন (Link Target Type) *
                  </label>
                  <div className="flex items-center gap-6">
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-gray-800">
                      <input
                        type="radio"
                        name="footerLinkType"
                        value="page"
                        checked={footerLinkForm.linkType !== 'external'}
                        onChange={() =>
                          setFooterLinkForm({
                            ...footerLinkForm,
                            linkType: 'page',
                            pageId: footerLinkForm.pageId || 'home',
                          })
                        }
                        className="text-emerald-800 focus:ring-emerald-800"
                      />
                      <span>ওয়েবসাইটের অভ্যন্তরীণ পেজ (Internal Page)</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-gray-800">
                      <input
                        type="radio"
                        name="footerLinkType"
                        value="external"
                        checked={footerLinkForm.linkType === 'external'}
                        onChange={() =>
                          setFooterLinkForm({ ...footerLinkForm, linkType: 'external' })
                        }
                        className="text-emerald-800 focus:ring-emerald-800"
                      />
                      <span>বাহ্যিক ওয়েব লিংক (External URL)</span>
                    </label>
                  </div>
                </div>

                {/* Internal Page Selector */}
                {footerLinkForm.linkType !== 'external' ? (
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      কোন পেজে যাবে তা নির্ধারণ করুন *
                    </label>
                    <select
                      value={footerLinkForm.pageId || 'home'}
                      onChange={(e) =>
                        setFooterLinkForm({ ...footerLinkForm, pageId: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded bg-white text-sm focus:ring-2 focus:ring-[#12432f] focus:outline-hidden"
                    >
                      {availablePages.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center gap-2 pt-2">
                      <input
                        type="checkbox"
                        id="openInNewTabFooterPage"
                        checked={!!footerLinkForm.openInNewTab}
                        onChange={(e) =>
                          setFooterLinkForm({ ...footerLinkForm, openInNewTab: e.target.checked })
                        }
                        className="w-4 h-4 text-emerald-800 rounded focus:ring-emerald-800 cursor-pointer"
                      />
                      <label htmlFor="openInNewTabFooterPage" className="text-xs font-semibold text-gray-700 cursor-pointer">
                        নতুন ব্রাউজার ট্যাবে পেজটি খুলুন (Open in New Tab)
                      </label>
                    </div>
                  </div>
                ) : (
                  /* External URL Input */
                  <div className="space-y-2">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">
                        বাহ্যিক ওয়েব লিংক (URL) *
                      </label>
                      <input
                        type="url"
                        required
                        value={footerLinkForm.externalUrl || ''}
                        onChange={(e) =>
                          setFooterLinkForm({ ...footerLinkForm, externalUrl: e.target.value })
                        }
                        placeholder="https://nu.ac.bd অথবা https://..."
                        className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-[#12432f] focus:outline-hidden bg-white"
                      />
                      <p className="text-[11px] text-gray-500 mt-1">
                        সম্পূর্ণ লিঙ্ক লিখুন (যেমন: https:// দিয়ে শুরু)
                      </p>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="checkbox"
                        id="openInNewTabFooter"
                        checked={footerLinkForm.openInNewTab !== false}
                        onChange={(e) =>
                          setFooterLinkForm({ ...footerLinkForm, openInNewTab: e.target.checked })
                        }
                        className="w-4 h-4 text-emerald-800 rounded focus:ring-emerald-800 cursor-pointer"
                      />
                      <label htmlFor="openInNewTabFooter" className="text-xs font-semibold text-gray-700 cursor-pointer">
                        নতুন ব্রাউজার ট্যাবে লিঙ্কটি খুলুন (Open in New Tab)
                      </label>
                    </div>
                  </div>
                )}

                {/* Visibility Option */}
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="footerLinkIsVisible"
                    checked={footerLinkForm.isVisible !== false}
                    onChange={(e) =>
                      setFooterLinkForm({ ...footerLinkForm, isVisible: e.target.checked })
                    }
                    className="w-4 h-4 text-emerald-800 rounded focus:ring-emerald-800 cursor-pointer"
                  />
                  <label htmlFor="footerLinkIsVisible" className="text-xs font-semibold text-gray-700 cursor-pointer">
                    এই লিঙ্কটি ফুটারে প্রদর্শন করুন (Visible)
                  </label>
                </div>

                {/* Form Buttons */}
                <div className="flex items-center gap-2 pt-2 border-t border-amber-200">
                  <button
                    type="submit"
                    className="btn btn-gold text-xs py-2 px-5 flex items-center gap-1.5 font-bold cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>{editingFooterLinkId ? 'আপডেট সংরক্ষণ করুন' : 'ফুটার লিঙ্ক যুক্ত করুন'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingFooterLink(false);
                      setEditingFooterLinkId(null);
                    }}
                    className="px-4 py-2 border border-gray-300 rounded text-xs font-semibold text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
                  >
                    বাতিল
                  </button>
                </div>
              </form>
            )}

            {/* Footer Links Lists by Column */}
            <div className="space-y-6">
              {/* Column 2: Quick Links */}
              <div className="space-y-3">
                <div className="flex items-center justify-between bg-emerald-50/60 p-3 rounded-md border border-emerald-200">
                  <div>
                    <h5 className="font-bold text-sm text-[#12432f] flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#c89b3c]" />
                      <span>কলাম ২: গুরুত্বপূর্ণ লিঙ্ক ({currentFooterLinks.filter((l) => l.column !== 'services').length} টি)</span>
                    </h5>
                    <p className="text-[11px] text-gray-600 mt-0.5">
                      ফুটারের ২য় কলামে প্রদর্শিত সকল লিঙ্ক। উপরে-নিচে নিয়ে ক্রম সাজাতে পারেন।
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleStartAddFooterLink('quick')}
                    className="px-2.5 py-1.5 bg-white border border-emerald-300 hover:bg-emerald-50 text-[#12432f] text-xs font-bold rounded flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>এই কলামে লিঙ্ক যোগ</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {currentFooterLinks
                    .map((item, originalIndex) => ({ item, originalIndex }))
                    .filter(({ item }) => item.column !== 'services')
                    .map(({ item, originalIndex }, colIndex, colArr) => {
                      const isFirst = colIndex === 0;
                      const isLast = colIndex === colArr.length - 1;
                      const isItemVisible = item.isVisible !== false;
                      const targetPage = availablePages.find((p) => p.id === item.pageId);

                      return (
                        <div
                          key={item.id}
                          className={`p-3 rounded-md border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                            !isItemVisible
                              ? 'bg-gray-50 border-gray-200 opacity-60'
                              : 'bg-white border-[#dcd4c0] hover:border-emerald-700/40 shadow-2xs'
                          }`}
                        >
                          <div className="flex items-center gap-3 flex-wrap sm:flex-nowrap">
                            {/* Reorder Buttons */}
                            <div className="flex items-center gap-1 bg-gray-100 p-1 rounded border border-gray-200">
                              <button
                                type="button"
                                disabled={isFirst}
                                onClick={() => handleMoveFooterLink(originalIndex, 'up')}
                                className={`p-1 rounded transition-colors ${
                                  isFirst
                                    ? 'text-gray-300 cursor-not-allowed'
                                    : 'text-gray-700 hover:bg-white hover:text-emerald-800 cursor-pointer'
                                }`}
                                title="উপরে নিন"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <span className="text-[11px] font-bold text-gray-500 px-1 min-w-[20px] text-center">
                                #{colIndex + 1}
                              </span>
                              <button
                                type="button"
                                disabled={isLast}
                                onClick={() => handleMoveFooterLink(originalIndex, 'down')}
                                className={`p-1 rounded transition-colors ${
                                  isLast
                                    ? 'text-gray-300 cursor-not-allowed'
                                    : 'text-gray-700 hover:bg-white hover:text-emerald-800 cursor-pointer'
                                }`}
                                title="নিচে নিন"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {/* Link Details */}
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-sm text-[#12432f]">
                                  {item.label}
                                </span>
                                {!isItemVisible && (
                                  <span className="px-2 py-0.5 rounded bg-gray-200 text-gray-700 text-[10.5px] font-bold">
                                    লুকানো (Hidden)
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 text-xs text-gray-500 mt-0.5 flex-wrap">
                                {item.linkType === 'external' ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 text-[11px]">
                                    <ExternalLink className="w-3 h-3 text-blue-600" />
                                    <span className="truncate max-w-[220px]">
                                      {item.externalUrl || 'URL নেই'}
                                    </span>
                                    {item.openInNewTab && (
                                      <span className="text-[10px] text-blue-600 font-bold ml-1">
                                        (নতুন ট্যাব)
                                      </span>
                                    )}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-900 border border-emerald-200 text-[11px]">
                                    <FileText className="w-3 h-3 text-emerald-700" />
                                    <span>পেজ: {targetPage ? targetPage.name : item.pageId || 'হোম'}</span>
                                    {item.openInNewTab && (
                                      <span className="text-[10px] text-emerald-700 font-bold ml-1">
                                        (নতুন ট্যাব)
                                      </span>
                                    )}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Action Buttons */}
                          <div className="flex items-center gap-1.5 self-end sm:self-center">
                            <button
                              type="button"
                              onClick={() => handleToggleFooterLinkVisibility(item.id)}
                              className={`p-1.5 rounded text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                                isItemVisible
                                  ? 'text-emerald-700 hover:bg-emerald-50'
                                  : 'text-gray-400 hover:bg-gray-200'
                              }`}
                              title={isItemVisible ? 'লিঙ্কটি লুকান' : 'লিঙ্কটি দৃশ্যমান করুন'}
                            >
                              {isItemVisible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStartEditFooterLink(item)}
                              className="px-2.5 py-1.5 rounded border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-100 flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5 text-gray-500" />
                              <span>এডিট</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteFooterLink(item.id)}
                              className="px-2.5 py-1.5 rounded border border-red-200 text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>ডিলিট</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>

              {/* Column 3: Member Services */}
              <div className="space-y-3 pt-4 border-t border-gray-200">
                <div className="flex items-center justify-between bg-amber-50/60 p-3 rounded-md border border-amber-200">
                  <div>
                    <h5 className="font-bold text-sm text-[#12432f] flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-600" />
                      <span>কলাম ৩: সদস্য সেবা ও পোর্টাল ({currentFooterLinks.filter((l) => l.column === 'services').length} টি)</span>
                    </h5>
                    <p className="text-[11px] text-gray-600 mt-0.5">
                      ফুটারের ৩য় কলামে প্রদর্শিত সেবা, ফরম ও পোর্টালের লিঙ্কসমূহ।
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleStartAddFooterLink('services')}
                    className="px-2.5 py-1.5 bg-white border border-amber-300 hover:bg-amber-50 text-[#12432f] text-xs font-bold rounded flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>এই কলামে লিঙ্ক যোগ</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {currentFooterLinks
                    .map((item, originalIndex) => ({ item, originalIndex }))
                    .filter(({ item }) => item.column === 'services')
                    .map(({ item, originalIndex }, colIndex, colArr) => {
                      const isFirst = colIndex === 0;
                      const isLast = colIndex === colArr.length - 1;
                      const isItemVisible = item.isVisible !== false;
                      const targetPage = availablePages.find((p) => p.id === item.pageId);

                      return (
                        <div
                          key={item.id}
                          className={`p-3 rounded-md border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                            !isItemVisible
                              ? 'bg-gray-50 border-gray-200 opacity-60'
                              : 'bg-white border-[#dcd4c0] hover:border-amber-700/40 shadow-2xs'
                          }`}
                        >
                          <div className="flex items-center gap-3 flex-wrap sm:flex-nowrap">
                            {/* Reorder Buttons */}
                            <div className="flex items-center gap-1 bg-gray-100 p-1 rounded border border-gray-200">
                              <button
                                type="button"
                                disabled={isFirst}
                                onClick={() => handleMoveFooterLink(originalIndex, 'up')}
                                className={`p-1 rounded transition-colors ${
                                  isFirst
                                    ? 'text-gray-300 cursor-not-allowed'
                                    : 'text-gray-700 hover:bg-white hover:text-emerald-800 cursor-pointer'
                                }`}
                                title="উপরে নিন"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <span className="text-[11px] font-bold text-gray-500 px-1 min-w-[20px] text-center">
                                #{colIndex + 1}
                              </span>
                              <button
                                type="button"
                                disabled={isLast}
                                onClick={() => handleMoveFooterLink(originalIndex, 'down')}
                                className={`p-1 rounded transition-colors ${
                                  isLast
                                    ? 'text-gray-300 cursor-not-allowed'
                                    : 'text-gray-700 hover:bg-white hover:text-emerald-800 cursor-pointer'
                                }`}
                                title="নিচে নিন"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {/* Link Details */}
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-sm text-[#12432f]">
                                  {item.label}
                                </span>
                                {!isItemVisible && (
                                  <span className="px-2 py-0.5 rounded bg-gray-200 text-gray-700 text-[10.5px] font-bold">
                                    লুকানো (Hidden)
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 text-xs text-gray-500 mt-0.5 flex-wrap">
                                {item.linkType === 'external' ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 text-[11px]">
                                    <ExternalLink className="w-3 h-3 text-blue-600" />
                                    <span className="truncate max-w-[220px]">
                                      {item.externalUrl || 'URL নেই'}
                                    </span>
                                    {item.openInNewTab && (
                                      <span className="text-[10px] text-blue-600 font-bold ml-1">
                                        (নতুন ট্যাব)
                                      </span>
                                    )}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200 text-[11px]">
                                    <FileText className="w-3 h-3 text-amber-700" />
                                    <span>পেজ: {targetPage ? targetPage.name : item.pageId || 'হোম'}</span>
                                    {item.openInNewTab && (
                                      <span className="text-[10px] text-amber-700 font-bold ml-1">
                                        (নতুন ট্যাব)
                                      </span>
                                    )}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Action Buttons */}
                          <div className="flex items-center gap-1.5 self-end sm:self-center">
                            <button
                              type="button"
                              onClick={() => handleToggleFooterLinkVisibility(item.id)}
                              className={`p-1.5 rounded text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                                isItemVisible
                                  ? 'text-emerald-700 hover:bg-emerald-50'
                                  : 'text-gray-400 hover:bg-gray-200'
                              }`}
                              title={isItemVisible ? 'লিঙ্কটি লুকান' : 'লিঙ্কটি দৃশ্যমান করুন'}
                            >
                              {isItemVisible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStartEditFooterLink(item)}
                              className="px-2.5 py-1.5 rounded border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-100 flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5 text-gray-500" />
                              <span>এডিট</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteFooterLink(item.id)}
                              className="px-2.5 py-1.5 rounded border border-red-200 text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>ডিলিট</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB: Event & Custom Forms Manager ================= */}
        {activeTab === 'forms' && (
          <AdminFormsManager
            data={data}
            onDataChange={onDataChange}
            onPreviewForm={(formId) => onNavigate(formId)}
          />
        )}

        {/* ================= TAB 2: Hero Cover Banner Slider ================= */}
        {activeTab === 'slides' && (
          <div className="space-y-6">
            {/* Hidden shared file input for hero banner uploads */}
            <input
              ref={heroBannerFileInputRef}
              type="file"
              accept="image/*"
              onChange={handleHeroBannerFileSelected}
              className="hidden"
            />

            <div className="bg-white border border-[#dcd4c0] p-5 rounded-sm shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-[#12432f]">
                  হোমপেজ ব্যানার স্লাইডার (Facebook পেজ কভার সাইজ — ৮২০ × ৩১২)
                </h3>
                <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                  যেকোনো বড় বা ভিন্ন সাইজের ছবি আপলোড করলে স্বয়ংক্রিয়ভাবে ক্রপ এডিটর ওপেন হবে — সেখান থেকে <strong>৮২০ × ৩১২</strong> কভার ফ্রেমে ঠিক করে সেভ করতে পারবেন।
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleTriggerBannerUpload(null)}
                  className="btn btn-gold text-xs py-2.5 px-4 flex items-center gap-1.5"
                >
                  <Upload className="w-4 h-4" />
                  <span>নতুন ব্যানার আপলোড ও যোগ করুন</span>
                </button>
                <button
                  type="button"
                  onClick={handleAddStarterSlide}
                  className="btn btn-outline text-xs py-2 px-3 flex items-center gap-1"
                  title="ডিফল্ট ডিজাইন করা ব্যানার স্লট যোগ করুন"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>খালি স্লাইড</span>
                </button>
              </div>
            </div>

            {data.heroSlides.map((slide, idx) => {
              const previewSrc =
                slide.imageUrl || `/images/hero-banner-${(idx % 2) + 1}.svg`;
              return (
                <div
                  key={slide.id || idx}
                  className="bg-white border border-[#dcd4c0] p-5 rounded-sm relative shadow-xs space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#dcd4c0] pb-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold bg-emerald-100 text-emerald-900 px-2.5 py-1 rounded">
                        ব্যানার #{idx + 1}
                      </span>
                      <div className="flex items-center gap-1 bg-gray-100 p-0.5 rounded border border-gray-200">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveSlide(idx, 'up')}
                          className="p-1 rounded text-gray-700 hover:bg-white hover:text-emerald-800 disabled:text-gray-300 disabled:cursor-not-allowed"
                          title="আগে নিন"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === data.heroSlides.length - 1}
                          onClick={() => handleMoveSlide(idx, 'down')}
                          className="p-1 rounded text-gray-700 hover:bg-white hover:text-emerald-800 disabled:text-gray-300 disabled:cursor-not-allowed"
                          title="পরে নিন"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleTriggerBannerUpload(idx)}
                        className="px-3 py-1.5 rounded text-xs font-bold bg-[#12432f] hover:bg-[#195a40] text-white flex items-center gap-1.5 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>নতুন ছবি আপলোড ও ক্রপ</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setHeroBannerCropState({ src: previewSrc, targetIndex: idx })
                        }
                        className="px-2.5 py-1.5 rounded text-xs font-bold border border-[#12432f] text-[#12432f] hover:bg-emerald-50 flex items-center gap-1 cursor-pointer"
                        title="বর্তমান ব্যানার পুনরায় ক্রপ করুন"
                      >
                        <Crop className="w-3.5 h-3.5" />
                        <span>আবার ক্রপ করুন</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteSlide(idx)}
                        className="px-2.5 py-1.5 rounded text-xs text-red-600 hover:bg-red-50 flex items-center gap-1 font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>মুছুন</span>
                      </button>
                    </div>
                  </div>

                  {/* Live 820x312 Facebook Cover Preview */}
                  <div className="border border-[#dcd4c0] rounded-xs overflow-hidden bg-[#0c2a1f]">
                    <img
                      src={previewSrc}
                      alt={slide.altText || `ব্যানার ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full aspect-[820/312] object-cover block"
                    />
                  </div>

                  {/* Optional Accessibility Label & Click Destination */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">
                        ব্যানারের নাম / বিবরণ (Alt Text — স্ক্রিনে দেখাবে না)
                      </label>
                      <input
                        type="text"
                        value={slide.altText || ''}
                        onChange={(e) => handleUpdateSlide(idx, 'altText', e.target.value)}
                        placeholder="যেমন: নবীনবরণ ২০২৬ কভার ব্যানার"
                        className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">
                        ব্যানারে ক্লিক করলে যে পেজে যাবে (ঐচ্ছিক)
                      </label>
                      <select
                        value={slide.targetLink || 'none'}
                        onChange={(e) => handleUpdateSlide(idx, 'targetLink', e.target.value)}
                        className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs bg-white"
                      >
                        <option value="none">কোনো লিংক নয় (শুধু ব্যানার দেখাবে)</option>
                        <option value="college-notice">কলেজ নোটিশ (Notice Board)</option>
                        <option value="news">সংবাদ ও কার্যক্রম (News)</option>
                        <option value="about">পরিচিতি ও ইতিহাস (About)</option>
                        <option value="supporter-form">সমর্থক ফরম (Supporter Form)</option>
                        <option value="scholarship">শিক্ষাবৃত্তি আবেদন (Scholarship)</option>
                        <option value="mission">৫ দফা কর্মসূচি (Mission)</option>
                        <option value="leadership">সাংগঠনিক কাঠামো (Leadership)</option>
                        <option value="event-forms">ইভেন্ট ফরম সমূহ (Event Forms)</option>
                        <option value="contact">যোগাযোগ পেজ (Contact)</option>
                      </select>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ================= TAB: About & History Management ================= */}
        {activeTab === 'about' && (
          <div className="bg-white border border-[#dcd4c0] p-6 rounded-sm space-y-6 shadow-xs">
            <div className="flex items-center justify-between border-b border-[#dcd4c0] pb-4">
              <div>
                <h3 className="text-xl font-bold text-[#12432f] flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-[#c89b3c]" />
                  <span>পরিচিতি ও ইতিহাস ব্যবস্থাপনা (About & History)</span>
                </h3>
                <p className="text-xs text-gray-500 mt-1">
                  হোমপেজের সংক্ষিপ্ত পরিচিতি এবং মূল পরিচিতি পেজের বিস্তারিত ইতিহাস এখান থেকে পরিবর্তন করুন।
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const updated = {
                    ...data,
                    aboutText: { ...initialSiteData.aboutText },
                  };
                  onDataChange(updated);
                  saveSiteData(updated);
                  showSavedAlert();
                }}
                className="px-3 py-1.5 bg-emerald-50 text-emerald-800 border border-emerald-300 hover:bg-emerald-100 rounded text-xs font-bold transition-colors cursor-pointer"
              >
                ডিফল্ট টেক্সটে রিসেট করুন
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  পরিচিতি সেকশন শিরোনাম (Heading) *
                </label>
                <input
                  type="text"
                  value={data.aboutText?.heading || ''}
                  onChange={(e) => handleUpdateAbout('heading', e.target.value)}
                  className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs font-bold text-[#12432f]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  উপ-শিরোনাম (Subheading)
                </label>
                <input
                  type="text"
                  value={data.aboutText?.subheading || ''}
                  onChange={(e) => handleUpdateAbout('subheading', e.target.value)}
                  className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs text-gray-700"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  ১ম পরিচিতিমূলক অনুচ্ছেদ (Paragraph 1) *
                </label>
                <textarea
                  rows={3}
                  value={data.aboutText?.paragraph1 || ''}
                  onChange={(e) => handleUpdateAbout('paragraph1', e.target.value)}
                  className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  ২য় পরিচিতিমূলক অনুচ্ছেদ (Paragraph 2) *
                </label>
                <textarea
                  rows={3}
                  value={data.aboutText?.paragraph2 || ''}
                  onChange={(e) => handleUpdateAbout('paragraph2', e.target.value)}
                  className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs leading-relaxed"
                />
              </div>

              <div className="border-t border-[#dcd4c0] pt-4">
                <label className="block text-xs font-bold text-[#12432f] mb-1">
                  কলেজ ও শিবিরের বিস্তারিত ইতিহাস (Full History Article - HTML/Rich Text)
                </label>
                <p className="text-[11px] text-gray-500 mb-2">
                  পরিচিতি পেজের বিস্তারিত আর্টিকেলে এই অংশটি প্রদর্শিত হয়। অনুচ্ছেদ আলাদা করতে &lt;p&gt; ট্যাগ বা সাধারণ লাইন ব্রেক ব্যবহার করতে পারেন।
                </p>
                <textarea
                  rows={8}
                  value={data.aboutText?.historyHtml || ''}
                  onChange={(e) => handleUpdateAbout('historyHtml', e.target.value)}
                  placeholder="<p>সান্তাহার সরকারি কলেজের দীর্ঘ গৌরবোজ্জ্বল ইতিহাস...</p>"
                  className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs font-mono text-gray-800 leading-relaxed bg-gray-50/50"
                />
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB: Campus Facilities & Activities ================= */}
        {activeTab === 'campus' && (
          <div className="space-y-6">
            <div className="bg-white border border-[#dcd4c0] p-6 rounded-sm shadow-xs">
              <div className="flex items-center justify-between border-b border-[#dcd4c0] pb-4 mb-6">
                <div>
                  <h3 className="text-xl font-bold text-[#12432f] flex items-center gap-2">
                    <Building2 className="w-5 h-5 text-[#c89b3c]" />
                    <span>ক্যাম্পাস কার্যক্রম ও সুবিধাসমূহ (Campus Facilities)</span>
                  </h3>
                  <p className="text-xs text-gray-500 mt-1">
                    হোমপেজের 'ক্যাম্পাস ও শিক্ষার্থী কার্যক্রম' সেকশনের ৬টি মূল সুবিধার শিরোনাম, বিবরণ ও বুলেট পয়েন্ট সম্পাদনা করুন।
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const updated = {
                      ...data,
                      campusTabs: [...initialSiteData.campusTabs],
                    };
                    onDataChange(updated);
                    saveSiteData(updated);
                    showSavedAlert();
                  }}
                  className="px-3 py-1.5 bg-emerald-50 text-emerald-800 border border-emerald-300 hover:bg-emerald-100 rounded text-xs font-bold transition-colors cursor-pointer"
                >
                  ডিফল্টে রিসেট করুন
                </button>
              </div>

              <div className="space-y-8">
                {(data.campusTabs || initialSiteData.campusTabs).map((tabItem, tabIdx) => (
                  <div
                    key={tabItem.id || tabItem.tabKey || tabIdx}
                    className="p-5 bg-[#faf7f0] border border-[#dcd4c0] rounded-xs space-y-4"
                  >
                    <div className="flex items-center justify-between border-b border-[#dcd4c0] pb-2">
                      <span className="text-xs font-bold bg-[#12432f] text-white px-2.5 py-1 rounded">
                        ট্যাব #{tabIdx + 1}: {tabItem.tabTitle}
                      </span>
                      <span className="text-xs text-gray-500 font-mono">
                        Key: {tabItem.tabKey}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-gray-700 mb-1">
                          ট্যাব বাটন নাম (Tab Title) *
                        </label>
                        <input
                          type="text"
                          value={tabItem.tabTitle}
                          onChange={(e) => handleUpdateCampusTab(tabIdx, 'tabTitle', e.target.value)}
                          className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs bg-white font-bold text-[#12432f]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-gray-700 mb-1">
                          মূল শিরোনাম (Card Heading) *
                        </label>
                        <input
                          type="text"
                          value={tabItem.heading}
                          onChange={(e) => handleUpdateCampusTab(tabIdx, 'heading', e.target.value)}
                          className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs bg-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">
                        বিস্তারিত বিবরণ (Body Paragraph)
                      </label>
                      <textarea
                        rows={2}
                        value={tabItem.body}
                        onChange={(e) => handleUpdateCampusTab(tabIdx, 'body', e.target.value)}
                        className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs bg-white leading-relaxed"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="text-xs font-bold text-[#12432f]">
                          কার্যক্রম ও বুলেট পয়েন্ট তালিকা ({tabItem.points?.length || 0} টি)
                        </label>
                        <button
                          type="button"
                          onClick={() => handleAddCampusPoint(tabIdx)}
                          className="px-2 py-1 bg-emerald-100 hover:bg-emerald-200 text-emerald-900 rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>পয়েন্ট যোগ করুন</span>
                        </button>
                      </div>

                      <div className="space-y-2">
                        {(tabItem.points || []).map((point, ptIdx) => (
                          <div key={ptIdx} className="flex items-center gap-2">
                            <span className="text-xs font-bold text-[#c89b3c] flex-none">✓</span>
                            <input
                              type="text"
                              value={point}
                              onChange={(e) => handleUpdateCampusPoint(tabIdx, ptIdx, e.target.value)}
                              className="w-full px-2.5 py-1.5 border border-[#dcd4c0] text-xs rounded-xs bg-white"
                            />
                            <button
                              type="button"
                              onClick={() => handleDeleteCampusPoint(tabIdx, ptIdx)}
                              className="p-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded"
                              title="পয়েন্ট মুছুন"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 3: College Notices ================= */}
        {activeTab === 'notices' && (
          <div className="space-y-4 sm:space-y-6">
            {/* Header Section */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 sm:p-5 rounded-lg border border-[#dcd4c0] shadow-xs">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-[#12432f]">
                  সান্তাহার সরকারি কলেজ নোটিশ ব্যবস্থাপনা
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  নতুন কলেজ নোটিশ প্রকাশ করুন, পিডিএফ/ছবি আপডেট করুন অথবা নোটিশ ডিলিট করুন
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsAddingNotice(true);
                  setEditingNoticeId(null);
                  setIsAddingNewCategory(false);
                  setNewCategoryName('');
                  setNewCategoryError('');
                  const initialCat = availableNoticeCategories[0] || 'এইচএসসি';
                  setNoticeForm({
                    category: initialCat,
                    isImportant: false,
                    date: new Date().toLocaleDateString('bn-BD', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    }),
                  });
                  window.scrollTo({ top: 120, behavior: 'smooth' });
                }}
                className="btn btn-gold text-xs sm:text-sm py-2.5 px-4 flex items-center justify-center gap-1.5 w-full sm:w-auto shadow-xs font-bold h-10 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>নতুন নোটিশ যোগ করুন</span>
              </button>
            </div>

            {/* Notice Form (Add / Edit) */}
            {(isAddingNotice || editingNoticeId) && (
              <div className="bg-white border-2 border-[#12432f] p-3.5 sm:p-6 rounded-lg shadow-md">
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#dcd4c0]">
                  <h4 className="font-bold text-sm sm:text-base text-[#12432f] flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#c89b3c]" />
                    <span>{editingNoticeId ? 'নোটিশ সংশোধন ও ফাইল আপডেট' : 'নতুন কলেজ নোটিশ প্রকাশ'}</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingNotice(false);
                      setEditingNoticeId(null);
                    }}
                    className="text-xs text-gray-500 hover:text-red-600 p-1 rounded-sm"
                    title="বন্ধ করুন"
                  >
                    ✕ বাতিল
                  </button>
                </div>

                <form onSubmit={handleSaveNotice} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-gray-700 mb-1">
                        নোটিশের শিরোনাম *
                      </label>
                      <input
                        type="text"
                        required
                        value={noticeForm.title || ''}
                        onChange={(e) =>
                          setNoticeForm({ ...noticeForm, title: e.target.value })
                        }
                        placeholder="উদা: একাদশ শ্রেণির বার্ষিক পরীক্ষার সময়সূচি প্রকাশ।"
                        className="w-full px-3 py-2.5 sm:py-2 border border-[#dcd4c0] text-base sm:text-sm rounded-md focus:ring-2 focus:ring-[#12432f] focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-bold text-gray-700">
                          প্রকাশের তারিখ *
                        </label>
                        <span className="text-[11px] text-emerald-800 font-semibold">
                          📅 ক্যালেন্ডার বা সরাসরি লিখুন
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={noticeForm.date || ''}
                          onChange={(e) =>
                            setNoticeForm({ ...noticeForm, date: e.target.value })
                          }
                          placeholder="উদা: ১৮ সেপ্টেম্বর, ২০২৬"
                          className="flex-1 px-3 py-2.5 sm:py-2 border border-[#dcd4c0] text-base sm:text-sm rounded-md focus:ring-2 focus:ring-[#12432f] focus:outline-hidden bg-white"
                        />
                        {/* Quick Date Picker button */}
                        <div className="relative flex-none" title="ক্যালেন্ডার থেকে তারিখ বাছাই করুন">
                          <input
                            type="date"
                            value={parseDateToIso(noticeForm.date || '')}
                            onChange={(e) => {
                              if (e.target.value) {
                                const bnDate = isoToBengaliDate(e.target.value);
                                setNoticeForm({ ...noticeForm, date: bnDate });
                              }
                            }}
                            className="opacity-0 absolute inset-0 w-full h-full cursor-pointer z-10"
                          />
                          <button
                            type="button"
                            className="p-2.5 sm:p-2 bg-emerald-50 text-emerald-800 border border-emerald-300 rounded-md hover:bg-emerald-100 flex items-center justify-center cursor-pointer transition-colors shadow-2xs"
                            title="ক্যালেন্ডার থেকে তারিখ নির্বাচন করুন"
                          >
                            <Calendar className="w-5 h-5 text-emerald-800" />
                          </button>
                        </div>
                      </div>
                      <p className="text-[11px] text-gray-500 mt-1">
                        📌 <strong>তারিখ অনুযায়ী ক্রম:</strong> নতুন/লেটেস্ট তারিখের নোটিশটি সবার উপরে থাকবে এবং পুরাতন তারিখের নোটিশ ক্রমান্বয়ে নিচে নেমে যাবে।
                      </p>
                    </div>
                  </div>

                  {/* নোটিশের ক্যাটাগরি নির্বাচন, নতুন ক্যাটাগরি তৈরি ও সরাসরি লেখার ব্যবস্থাপনা */}
                  <div className="bg-[#fcfdfc] border border-[#dcd4c0] rounded-lg p-3.5 sm:p-4 space-y-3 shadow-2xs">
                    {/* Header Row: Label & Actions */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#e8e2d4] pb-2.5">
                      <div className="flex items-center gap-2">
                        <Tag className="w-4 h-4 text-[#12432f]" />
                        <label className="text-xs sm:text-sm font-bold text-[#12432f]">
                          নোটিশের ক্যাটাগরি নির্বাচন ও এন্ট্রি *
                        </label>
                        <span className="text-[11px] text-gray-500 hidden md:inline">
                          (ড্রপডাউন বা নিচের বাটন থেকে সিলেক্ট করুন অথবা সরাসরি টাইপ করুন)
                        </span>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => {
                            setIsAddingNewCategory(!isAddingNewCategory);
                            setNewCategoryError('');
                          }}
                          className="text-xs font-bold px-2.5 py-1.5 rounded bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-300 flex items-center gap-1 transition-colors cursor-pointer shadow-2xs"
                          title="নতুন ক্যাটাগরি তৈরি করুন"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>নতুন ক্যাটাগরি যোগ</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setShowCategoryManager(!showCategoryManager)}
                          className="text-xs font-medium px-2.5 py-1.5 rounded text-gray-700 hover:text-gray-900 bg-white hover:bg-gray-50 border border-gray-300 flex items-center gap-1 transition-colors cursor-pointer"
                          title="ক্যাটাগরি তালিকা দেখুন ও পরিচালনা করুন"
                        >
                          <Settings className="w-3 h-3 text-gray-500" />
                          <span>ক্যাটাগরি তালিকা ({availableNoticeCategories.length})</span>
                        </button>
                      </div>
                    </div>

                    {/* Inline New Category Creation Box */}
                    {isAddingNewCategory && (
                      <div className="bg-emerald-50/90 border-2 border-emerald-400 rounded-md p-3 sm:p-3.5 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                            <FolderPlus className="w-4 h-4 text-emerald-700" />
                            নতুন ক্যাটাগরি তৈরি ও তালিকায় সেভ করুন
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setIsAddingNewCategory(false);
                              setNewCategoryName('');
                              setNewCategoryError('');
                            }}
                            className="text-xs text-gray-500 hover:text-red-600 font-bold px-1"
                          >
                            ✕ বন্ধ করুন
                          </button>
                        </div>
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                          <input
                            type="text"
                            value={newCategoryName}
                            onChange={(e) => {
                              setNewCategoryName(e.target.value);
                              if (newCategoryError) setNewCategoryError('');
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddNewNoticeCategory();
                              }
                            }}
                            placeholder="উদা: নির্বাচনী পরীক্ষা, ব্যবহারিক, একাদশ ভর্তি, স্কাউট..."
                            className="flex-1 px-3 py-2 text-sm bg-white border border-emerald-300 rounded-md focus:ring-2 focus:ring-[#12432f] focus:outline-hidden"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => handleAddNewNoticeCategory()}
                            className="btn btn-gold text-xs font-bold py-2 px-4 flex items-center justify-center gap-1 cursor-pointer h-9 shadow-xs"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>তৈরি ও সিলেক্ট করুন</span>
                          </button>
                        </div>
                        {newCategoryError && (
                          <p className="text-xs text-red-600 font-semibold">{newCategoryError}</p>
                        )}
                        <p className="text-[11px] text-emerald-900">
                          ✨ নতুন ক্যাটাগরি তৈরি করলে এটি স্থায়ীভাবে ক্যাটাগরি তালিকায় সংরক্ষিত হবে এবং ভবিষ্যতের যেকোনো নোটিশে বার বার না লিখে এক ক্লিকে সিলেক্ট করতে পারবেন।
                        </p>
                      </div>
                    )}

                    {/* Category Manager Drawer/List */}
                    {showCategoryManager && (
                      <div className="bg-amber-50/80 border border-amber-300 rounded-md p-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-amber-950">
                            বর্তমানে উপলব্ধ সকল ক্যাটাগরি তালিকা ({availableNoticeCategories.length}টি)
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowCategoryManager(false)}
                            className="text-xs text-gray-500 hover:text-red-600"
                          >
                            ✕ বন্ধ
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-1.5 bg-white rounded border border-amber-200">
                          {availableNoticeCategories.map((cat) => (
                            <span
                              key={cat}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-gray-100 text-gray-800 text-xs font-medium border border-gray-200"
                            >
                              <span>{cat}</span>
                              <button
                                type="button"
                                onClick={() => handleDeleteNoticeCategory(cat)}
                                className="text-gray-400 hover:text-red-600 ml-1 text-sm font-bold"
                                title="ক্যাটাগরি মুছে ফেলুন"
                              >
                                ×
                              </button>
                            </span>
                          ))}
                        </div>
                        <p className="text-[11px] text-gray-600">
                          টিপস: কোনো ক্যাটাগরি আর প্রয়োজন না হলে তার পাশের '×' বাটনে ক্লিক করে ডিলিট করতে পারেন।
                        </p>
                      </div>
                    )}

                    {/* Side-by-Side: 1. Dropdown Select + 2. Direct Text Input */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-xs font-bold text-gray-700">
                            ১. তালিকা থেকে সিলেক্ট করুন (Select)
                          </label>
                          <span className="text-[11px] text-emerald-800 font-semibold">
                            📂 {availableNoticeCategories.length}টি ক্যাটাগরি
                          </span>
                        </div>
                        <select
                          value={
                            availableNoticeCategories.includes(noticeForm.category || '')
                              ? noticeForm.category
                              : '__custom__'
                          }
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === '__new__') {
                              setIsAddingNewCategory(true);
                            } else if (val === '__custom__') {
                              // User wants to type custom
                            } else if (val) {
                              setNoticeForm({ ...noticeForm, category: val });
                            }
                          }}
                          className="w-full px-3 py-2.5 sm:py-2 border border-[#dcd4c0] text-base sm:text-sm rounded-md focus:ring-2 focus:ring-[#12432f] focus:outline-hidden bg-white font-medium cursor-pointer"
                        >
                          <option value="">-- ক্যাটাগরি বেছে নিন --</option>
                          {availableNoticeCategories.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                          <option value="__custom__">✏️ সরাসরি নিজে কাস্টম লিখুন...</option>
                          <option value="__new__">➕ নতুন ক্যাটাগরি যোগ করুন...</option>
                        </select>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-xs font-bold text-gray-700">
                            ২. সরাসরি লিখুন বা পরিবর্তন করুন (Input)
                          </label>
                          <span className="text-[11px] text-gray-500 font-medium">
                            পাশাপাশি সরাসরি লেখার অপশন
                          </span>
                        </div>
                        <input
                          type="text"
                          value={noticeForm.category || ''}
                          onChange={(e) =>
                            setNoticeForm({ ...noticeForm, category: e.target.value })
                          }
                          placeholder="উদা: এইচএসসি / ডিগ্রি (পাস) / অনার্স / পরীক্ষা / ভর্তি"
                          className="w-full px-3 py-2.5 sm:py-2 border border-[#dcd4c0] text-base sm:text-sm rounded-md focus:ring-2 focus:ring-[#12432f] focus:outline-hidden bg-white font-medium"
                        />
                      </div>
                    </div>

                    {/* Quick Category Badges/Chips for Instant 1-Click Selection (বার বার লিখতে যেন না হয়) */}
                    <div className="pt-1">
                      <div className="flex items-center justify-between mb-1.5 flex-wrap gap-1">
                        <span className="text-[11px] font-bold text-gray-700 flex items-center gap-1">
                          ⚡ দ্রুত বাছাইয়ের বাটন (বার বার টাইপ না করে এক ক্লিকে সিলেক্ট করুন):
                        </span>
                        <span className="text-[11px] text-emerald-800 font-semibold">
                          নির্বাচিত: {noticeForm.category || 'সাধারণ'}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {availableNoticeCategories.map((cat) => {
                          const isSelected = (noticeForm.category || '').trim() === cat;
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => setNoticeForm({ ...noticeForm, category: cat })}
                              className={`text-xs px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer flex items-center gap-1 ${
                                isSelected
                                  ? 'bg-[#12432f] text-white shadow-xs ring-2 ring-[#c89b3c]'
                                  : 'bg-emerald-50/90 text-[#12432f] hover:bg-emerald-100 hover:text-emerald-900 border border-emerald-200'
                              }`}
                            >
                              {isSelected && <Check className="w-3 h-3 text-[#c89b3c]" />}
                              <span>{cat}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Attachment Filename & Important Toggle Row */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                    <div className="sm:col-span-2">
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-bold text-gray-700">
                          পিডিএফ বা ফাইলের নাম
                        </label>
                        <span className="text-[11px] text-emerald-800 font-semibold">
                          ✏️ অরিজিনাল নাম / পরিবর্তনযোগ্য
                        </span>
                      </div>
                      <input
                        type="text"
                        value={noticeForm.fileName || ''}
                        onChange={(e) => {
                          const newName = e.target.value;
                          setNoticeForm((prev) => {
                            const updatedAtts = (prev.attachments || []).map((att, idx) =>
                              idx === 0 ? { ...att, name: newName } : att
                            );
                            return {
                              ...prev,
                              fileName: newName,
                              attachments:
                                prev.attachments && prev.attachments.length > 0
                                  ? updatedAtts
                                  : prev.attachments,
                            };
                          });
                        }}
                        placeholder="ফাইল আপলোড করলে মূল নাম স্বয়ংক্রিয়ভাবে বসবে..."
                        className="w-full px-3 py-2.5 sm:py-2 border border-[#dcd4c0] text-base sm:text-sm rounded-md focus:ring-2 focus:ring-[#12432f] focus:outline-hidden bg-white font-medium"
                      />
                      <p className="text-[11px] text-gray-500 mt-1">
                        📁 <strong>অরিজিনাল নাম:</strong> ফাইল আপলোড করলে স্বয়ংক্রিয়ভাবে তার মূল ফাইলের নাম এখানে বসবে। আপনি চাইলে নিজের প্রয়োজনমতো নাম পরিবর্তনও করতে পারবেন।
                      </p>
                    </div>
                    <div className="flex items-center gap-2 pt-1 sm:pt-6">
                      <input
                        type="checkbox"
                        id="isNoticeImp"
                        checked={noticeForm.isImportant || false}
                        onChange={(e) =>
                          setNoticeForm({ ...noticeForm, isImportant: e.target.checked })
                        }
                        className="w-4 h-4 text-emerald-800 rounded-sm cursor-pointer"
                      />
                      <label htmlFor="isNoticeImp" className="text-xs font-bold text-red-700 cursor-pointer select-none">
                        জরুরি নোটিশ হিসেবে চিহ্নিত করুন
                      </label>
                    </div>
                  </div>

                  {/* সংযুক্ত ফাইল ও ডকুমেন্টস (PDF ও ফটো আপলোড) - মূল অংশ */}
                  <div className="bg-[#f7f9f8] border-2 border-dashed border-[#12432f]/40 hover:border-[#12432f] rounded-lg p-3 sm:p-4 space-y-3 transition-colors">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div>
                        <label className="block text-xs sm:text-sm font-bold text-[#12432f] flex items-center gap-1.5">
                          <Paperclip className="w-4 h-4 text-emerald-800 flex-none" />
                          <span>নোটিশের ফাইল (PDF ডকুমেন্ট বা ফটো/ছবি আপলোড)</span>
                        </label>
                        <p className="text-[11px] sm:text-xs text-gray-600 mt-0.5">
                          মোবাইল থেকে সরাসরি ছবি তুলে বা ফাইল ম্যানেজার থেকে PDF ও ফটো নির্বাচন করুন। মূল ফাইলের নামেই সংরক্ষিত হবে।
                        </p>
                      </div>
                      {noticeForm.attachments && noticeForm.attachments.length > 0 && (
                        <span className="text-xs bg-emerald-100 text-emerald-900 font-bold px-2.5 py-1 rounded-md">
                          মোট {noticeForm.attachments.length}টি ফাইল নির্বাচিত
                        </span>
                      )}
                    </div>

                    {/* ফাইল ইনপুট ড্রপজোন */}
                    <div className="relative border border-gray-300 rounded-lg p-4 sm:p-5 text-center bg-white transition-colors cursor-pointer group hover:bg-emerald-50/40">
                      <input
                        type="file"
                        multiple
                        accept=".pdf,application/pdf,image/*"
                        onChange={handleNoticeFileUpload}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                        id="notice-multi-file-input"
                      />
                      <div className="flex flex-col items-center justify-center pointer-events-none">
                        <div className="flex items-center gap-2 mb-2">
                          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-emerald-100 text-emerald-900 flex items-center justify-center">
                            <Upload className="w-4 h-4 sm:w-5 sm:h-5" />
                          </div>
                          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-red-100 text-red-700 flex items-center justify-center text-xs font-bold">
                            PDF
                          </div>
                          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center">
                            <ImageIcon className="w-4 h-4 sm:w-5 sm:h-5" />
                          </div>
                        </div>
                        <p className="text-xs sm:text-sm font-bold text-gray-800 group-hover:text-emerald-800 transition-colors">
                          {isProcessingNoticeFiles ? 'ফাইল প্রসেসিং হচ্ছে...' : 'মোবাইল থেকে PDF ফাইল বা ছবি নির্বাচন করতে ট্যাপ করুন'}
                        </p>
                        <p className="text-[11px] sm:text-xs text-gray-500 mt-1">
                          সাপোর্টেড ফরম্যাট: .pdf, .jpg, .jpeg, .png, .webp (এক বা একাধিক ফাইল) • আপলোড করলে মূল নাম অপরিবর্তিত থাকবে
                        </p>
                        <span className="inline-block mt-2 px-3 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded text-xs font-semibold">
                          📁 ফাইল বা ফটো বাছুন
                        </span>
                      </div>
                    </div>

                    {/* সংযুক্ত ফাইলের তালিকা - মোবাইল অপটিমাইজড ও নাম পরিবর্তনের সুবিধাসহ */}
                    {noticeForm.attachments && noticeForm.attachments.length > 0 && (
                      <div className="space-y-2 pt-2">
                        <div className="flex items-center justify-between flex-wrap gap-1 text-xs font-bold text-gray-700">
                          <span>সংযুক্ত ফাইলসমূহের তালিকা:</span>
                          <span className="text-[11px] text-emerald-800 font-semibold">
                            ✏️ ফাইলের নাম পরিবর্তন করতে "নাম পরিবর্তন" আইকনে ক্লিক করুন
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {noticeForm.attachments.map((att, idx) => {
                            const isEditingThis = editingAttId === att.id;
                            return (
                              <div
                                key={att.id || idx}
                                className={`flex flex-col gap-2 p-2.5 sm:p-3 bg-white border ${
                                  isEditingThis
                                    ? 'border-[#12432f] ring-2 ring-[#12432f]/20'
                                    : 'border-gray-200'
                                } rounded-md shadow-2xs transition-all`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2.5 overflow-hidden flex-1 min-w-0">
                                    {att.type === 'image' ? (
                                      <img
                                        src={att.url}
                                        alt={att.name}
                                        referrerPolicy="no-referrer"
                                        className="w-11 h-11 object-cover rounded border border-gray-200 flex-none bg-gray-50"
                                      />
                                    ) : (
                                      <div className="w-11 h-11 rounded bg-red-100 text-red-700 flex flex-col items-center justify-center flex-none font-bold text-[10px]">
                                        <FileText className="w-5 h-5 mb-0.5" />
                                        <span>PDF</span>
                                      </div>
                                    )}
                                    <div className="overflow-hidden flex-1 min-w-0">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <span
                                          className="text-xs font-bold text-gray-800 truncate"
                                          title={att.name}
                                        >
                                          {att.name}
                                        </span>
                                      </div>
                                      <div className="text-[11px] text-gray-500 flex items-center gap-1.5 mt-0.5">
                                        <span
                                          className={
                                            att.type === 'pdf'
                                              ? 'text-red-700 font-semibold'
                                              : 'text-blue-700 font-semibold'
                                          }
                                        >
                                          {att.type === 'pdf' ? 'পিডিএফ (PDF)' : 'ছবি (Image)'}
                                        </span>
                                        {att.size && (
                                          <span>
                                            •{' '}
                                            {att.size / 1024 > 1024
                                              ? (att.size / (1024 * 1024)).toFixed(1) + ' MB'
                                              : (att.size / 1024).toFixed(0) + ' KB'}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1 flex-none">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        isEditingThis
                                          ? setEditingAttId(null)
                                          : handleStartRenameAttachment(att.id, att.name)
                                      }
                                      className={`h-8 px-2 flex items-center gap-1 rounded-md border text-xs font-semibold cursor-pointer transition-colors ${
                                        isEditingThis
                                          ? 'bg-emerald-700 text-white border-emerald-700'
                                          : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                      }`}
                                      title="ফাইলের নাম পরিবর্তন করুন"
                                    >
                                      <Edit2 className="w-3.5 h-3.5" />
                                      <span className="hidden sm:inline">রিনেম</span>
                                    </button>
                                    <a
                                      href={att.url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="w-8 h-8 flex items-center justify-center text-emerald-800 hover:bg-emerald-50 bg-gray-50 border border-gray-200 rounded-md active:bg-emerald-100 cursor-pointer"
                                      title="প্রিভিউ দেখুন"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                    </a>
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveNoticeAttachment(att.id)}
                                      className="w-8 h-8 flex items-center justify-center text-red-600 hover:bg-red-50 bg-red-50/60 border border-red-200 rounded-md active:bg-red-100 cursor-pointer"
                                      title="ফাইলটি মুছে দিন"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>

                                {/* ইনলাইন নাম পরিবর্তন ফিল্ড */}
                                {isEditingThis && (
                                  <div className="pt-2 border-t border-emerald-100 flex flex-col gap-1.5 bg-emerald-50/50 p-2 rounded-md">
                                    <label className="text-[11px] font-bold text-emerald-900">
                                      ফাইলের নতুন নাম লিখুন:
                                    </label>
                                    <div className="flex items-center gap-1.5">
                                      <input
                                        type="text"
                                        value={editingAttName}
                                        onChange={(e) => setEditingAttName(e.target.value)}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                            e.preventDefault();
                                            handleSaveRenamedAttachment(att.id);
                                          } else if (e.key === 'Escape') {
                                            setEditingAttId(null);
                                          }
                                        }}
                                        autoFocus
                                        placeholder="ফাইলের নতুন নাম লিখুন..."
                                        className="flex-1 px-2.5 py-1.5 text-xs border border-emerald-500 rounded bg-white font-medium focus:ring-2 focus:ring-emerald-600 focus:outline-hidden"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => handleSaveRenamedAttachment(att.id)}
                                        className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                                        title="নাম সংরক্ষণ করুন"
                                      >
                                        <Check className="w-3.5 h-3.5" />
                                        <span>সংরক্ষণ</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setEditingAttId(null)}
                                        className="px-2 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded text-xs cursor-pointer transition-colors border border-gray-300"
                                        title="বাতিল"
                                      >
                                        ✕
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Form Actions (Large touch targets for mobile) */}
                  <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-3 border-t border-gray-200">
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddingNotice(false);
                        setEditingNoticeId(null);
                      }}
                      className="btn btn-outline h-11 sm:h-10 text-xs sm:text-sm py-2 px-5 text-center font-semibold w-full sm:w-auto"
                    >
                      বাতিল করুন
                    </button>
                    <button
                      type="submit"
                      className="btn btn-gold h-11 sm:h-10 text-xs sm:text-sm py-2 px-7 text-center font-bold w-full sm:w-auto shadow-xs"
                    >
                      {editingNoticeId ? 'নোটিশ আপডেট করুন' : 'নোটিশ প্রকাশ করুন'}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Notice List Section */}
            {(() => {
              const allSortedNotices = sortItemsByDate<CollegeNotice>(data.collegeNotices || []);
              const sortedNotices =
                noticeFilterCategory === 'সকল'
                  ? allSortedNotices
                  : allSortedNotices.filter((n) => n.category === noticeFilterCategory);
              return (
                <div className="space-y-3">
                  {/* Category Filter and Count Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white px-3.5 py-2.5 rounded-lg border border-[#dcd4c0] shadow-2xs">
                    <span className="text-xs font-bold text-[#12432f] flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-[#c89b3c]" />
                      <span>প্রকাশিত নোটিশের তালিকা</span>
                      <span className="bg-emerald-100 text-emerald-900 text-[11px] px-2 py-0.5 rounded-full font-bold ml-1">
                        মোট {allSortedNotices.length}টি
                      </span>
                      {noticeFilterCategory !== 'সকল' && (
                        <span className="text-xs text-gray-500 font-normal">
                          (ফিল্টারকৃত: {sortedNotices.length}টি)
                        </span>
                      )}
                    </span>

                    {/* Filter Selector */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs text-gray-500 font-medium">ক্যাটাগরি ফিল্টার:</span>
                      <select
                        value={noticeFilterCategory}
                        onChange={(e) => setNoticeFilterCategory(e.target.value)}
                        className="text-xs px-2.5 py-1.5 border border-[#dcd4c0] rounded-md bg-white font-medium focus:ring-1 focus:ring-[#12432f] cursor-pointer"
                      >
                        <option value="সকল">সকল ক্যাটাগরি ({allSortedNotices.length})</option>
                        {availableNoticeCategories.map((cat) => {
                          const count = allSortedNotices.filter((n) => n.category === cat).length;
                          return (
                            <option key={cat} value={cat}>
                              {cat} {count > 0 ? `(${count})` : ''}
                            </option>
                          );
                        })}
                      </select>
                      {noticeFilterCategory !== 'সকল' && (
                        <button
                          type="button"
                          onClick={() => setNoticeFilterCategory('সকল')}
                          className="text-xs text-red-600 hover:text-red-700 font-semibold px-1.5 py-1"
                        >
                          রিসেট ✕
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Mobile View: Cards Layout (optimized for thumb tapping on phones) */}
                  <div className="block sm:hidden space-y-3">
                    {(!sortedNotices || sortedNotices.length === 0) ? (
                      <div className="bg-white border border-[#dcd4c0] rounded-lg p-6 text-center text-gray-500 shadow-xs">
                        <FileText className="w-8 h-8 mx-auto mb-2 text-gray-400 opacity-60" />
                        <p className="text-sm font-semibold text-gray-700">বর্তমানে কোনো নোটিশ নেই</p>
                        <p className="text-xs text-gray-400 mt-1">নতুন নোটিশ যোগ করতে উপরের "নতুন নোটিশ যোগ করুন" বাটনে ট্যাপ করুন।</p>
                      </div>
                    ) : (
                      sortedNotices.map((notice) => (
                    <div
                      key={notice.id}
                      className="bg-white border border-[#dcd4c0] rounded-lg p-3.5 shadow-xs space-y-2.5 transition-all hover:border-[#12432f]/60"
                    >
                      {/* Top Row: Date & Category & Urgent badge */}
                      <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                        <span className="text-gray-500 font-medium">{notice.date}</span>
                        <div className="flex items-center gap-1.5">
                          <span className="bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded font-bold text-[11px]">
                            {notice.category}
                          </span>
                          {notice.isImportant && (
                            <span className="bg-red-600 text-white text-[10px] px-1.5 py-0.5 rounded font-bold">
                              জরুরি
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Title */}
                      <h4 className="font-bold text-sm text-[#12432f] leading-snug">
                        {notice.title}
                      </h4>

                      {/* Attached files summary */}
                      {notice.attachments && notice.attachments.length > 0 ? (
                        <div className="flex items-center gap-1.5 text-xs text-emerald-800 bg-emerald-50/80 border border-emerald-200/80 rounded-md px-2.5 py-1.5">
                          <Paperclip className="w-3.5 h-3.5 flex-none text-emerald-700" />
                          <span className="font-semibold">{notice.attachments.length}টি ফাইল সংযুক্ত</span>
                          <span className="text-gray-400">•</span>
                          <span className="truncate text-[11px] text-gray-600">
                            {notice.attachments.map((a) => a.name).join(', ')}
                          </span>
                        </div>
                      ) : (
                        <div className="text-[11px] text-gray-400 italic">
                          কোনো ফাইল সংযুক্ত নেই
                        </div>
                      )}

                      {/* Mobile Action Buttons (Full width, easy to tap) */}
                      <div className="flex items-center gap-2 pt-2 border-t border-gray-100">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoticeId(notice.id);
                            setIsAddingNotice(false);
                            setEditingAttId(null);
                            setEditingAttName('');
                            setNoticeForm(notice);
                            window.scrollTo({ top: 120, behavior: 'smooth' });
                          }}
                          className="flex-1 h-10 text-xs font-bold text-[#12432f] bg-emerald-50 hover:bg-emerald-100 active:bg-emerald-200 border border-emerald-300 rounded-md flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>সংশোধন / এডিট</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteNotice(notice.id)}
                          className="flex-1 h-10 text-xs font-bold text-red-700 bg-red-50 hover:bg-red-100 active:bg-red-200 border border-red-200 rounded-md flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>ডিলিট করুন</span>
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Desktop / Tablet View: Table */}
              <div className="hidden sm:block bg-white border border-[#dcd4c0] rounded-lg overflow-hidden shadow-xs">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#faf7f0] border-b border-[#dcd4c0] text-[#12432f] text-xs uppercase font-bold">
                      <th className="p-3">তারিখ</th>
                      <th className="p-3">ক্যাটাগরি</th>
                      <th className="p-3">নোটিশের শিরোনাম</th>
                      <th className="p-3 text-right">অ্যাকশন</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#dcd4c0]">
                    {(!sortedNotices || sortedNotices.length === 0) ? (
                      <tr>
                        <td colSpan={4} className="p-8 text-center text-gray-500">
                          <FileText className="w-8 h-8 mx-auto mb-2 text-gray-400 opacity-60" />
                          <p className="text-sm font-semibold text-gray-700">বর্তমানে কোনো নোটিশ নেই</p>
                          <p className="text-xs text-gray-400 mt-0.5">নতুন নোটিশ যোগ করতে উপরের "নতুন নোটিশ যোগ করুন" বাটনে ক্লিক করুন।</p>
                        </td>
                      </tr>
                    ) : (
                      sortedNotices.map((notice) => (
                      <tr key={notice.id} className="hover:bg-gray-50">
                        <td className="p-3 text-xs whitespace-nowrap">{notice.date}</td>
                        <td className="p-3 text-xs">
                          <span className="bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded">
                            {notice.category}
                          </span>
                        </td>
                        <td className="p-3 font-semibold text-[#12432f]">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span>{notice.title}</span>
                            {notice.isImportant && (
                              <span className="bg-red-100 text-red-700 text-[10px] px-1.5 py-0.5 rounded font-bold">
                                জরুরি
                              </span>
                            )}
                            {notice.attachments && notice.attachments.length > 0 && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                                <Paperclip className="w-3 h-3 text-emerald-700" />
                                <span>{notice.attachments.length} ফাইল</span>
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="p-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNoticeId(notice.id);
                              setIsAddingNotice(false);
                              setEditingAttId(null);
                              setEditingAttName('');
                              setNoticeForm(notice);
                              window.scrollTo({ top: 120, behavior: 'smooth' });
                            }}
                            className="p-2 text-emerald-800 hover:bg-emerald-50 rounded-md mr-1 cursor-pointer transition-colors"
                            title="সম্পাদনা"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteNotice(notice.id)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-md cursor-pointer transition-colors"
                            title="ডিলিট"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    )))}
                  </tbody>
                </table>
              </div>
            </div>
              );
            })()}
          </div>
        )}

        {/* ================= TAB 4: News & Posts ================= */}
        {activeTab === 'news' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-[#12432f]">
                  সংবাদ ও প্রেস বিজ্ঞপ্তি ব্যবস্থাপনা
                </h3>
                <p className="text-xs text-gray-500">
                  শাখার বিভিন্ন অনুষ্ঠান, সংবর্ধনা ও কার্যক্রমের সংবাদ যোগ ও আপডেট করুন
                </p>
              </div>
              <button
                onClick={() => {
                  setIsAddingNews(true);
                  setEditingNewsId(null);
                  setNewsForm({
                    category: 'সাংগঠনিক',
                    date: new Date().toLocaleDateString('bn-BD', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    }),
                    author: 'প্রচার ও মিডিয়া বিভাগ',
                  });
                }}
                className="btn btn-gold text-xs py-2 px-3.5 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>নতুন সংবাদ প্রকাশ</span>
              </button>
            </div>

            {/* News Form */}
            {(isAddingNews || editingNewsId) && (
              <div className="bg-white border-2 border-[#12432f] p-6 rounded-sm shadow-md">
                <h4 className="font-bold text-base text-[#12432f] mb-4 pb-2 border-b border-[#dcd4c0]">
                  {editingNewsId ? 'সংবাদ সম্পাদনা' : 'নতুন সংবাদ লিখুন'}
                </h4>
                <form onSubmit={handleSaveNews} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-gray-700 mb-1">
                        সংবাদের শিরোনাম *
                      </label>
                      <input
                        type="text"
                        required
                        value={newsForm.title || ''}
                        onChange={(e) => setNewsForm({ ...newsForm, title: e.target.value })}
                        placeholder="উদা: নবীন বরণ ও পরিচিতি অনুষ্ঠান সম্পন্ন"
                        className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-bold text-gray-700">
                          তারিখ
                        </label>
                        <span className="text-[11px] text-emerald-800 font-medium">
                          📅 ক্যালেন্ডার বা সরাসরি লিখুন
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={newsForm.date || ''}
                          onChange={(e) => setNewsForm({ ...newsForm, date: e.target.value })}
                          placeholder="উদা: ১৮ সেপ্টেম্বর, ২০২৬"
                          className="flex-1 px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs bg-white"
                        />
                        <div className="relative flex-none" title="ক্যালেন্ডার থেকে তারিখ বাছাই করুন">
                          <input
                            type="date"
                            value={parseDateToIso(newsForm.date || '')}
                            onChange={(e) => {
                              if (e.target.value) {
                                const bnDate = isoToBengaliDate(e.target.value);
                                setNewsForm({ ...newsForm, date: bnDate });
                              }
                            }}
                            className="opacity-0 absolute inset-0 w-full h-full cursor-pointer z-10"
                          />
                          <button
                            type="button"
                            className="p-2 bg-emerald-50 text-emerald-800 border border-emerald-300 rounded-xs hover:bg-emerald-100 flex items-center justify-center cursor-pointer transition-colors shadow-2xs"
                            title="ক্যালেন্ডার খুলুন"
                          >
                            <Calendar className="w-4 h-4 text-emerald-800" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">
                        ক্যাটাগরি
                      </label>
                      <input
                        type="text"
                        value={newsForm.category || ''}
                        onChange={(e) => setNewsForm({ ...newsForm, category: e.target.value })}
                        placeholder="উদা: সাংগঠনিক / সংবর্ধনা / রক্তদান"
                        className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">
                        প্রতিবেদক / বিভাগ
                      </label>
                      <input
                        type="text"
                        value={newsForm.author || ''}
                        onChange={(e) => setNewsForm({ ...newsForm, author: e.target.value })}
                        placeholder="প্রচার ও মিডিয়া বিভাগ"
                        className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      সংক্ষিপ্ত সারসংক্ষেপ (Excerpt)
                    </label>
                    <input
                      type="text"
                      value={newsForm.excerpt || ''}
                      onChange={(e) => setNewsForm({ ...newsForm, excerpt: e.target.value })}
                      placeholder="এক বা দুই লাইনে সংবাদের সারমর্ম"
                      className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs"
                    />
                  </div>

                  {/* সংবাদের ছবি / ফটো আপলোড সেকশন */}
                  <div className="bg-[#fcfdfc] border border-[#dcd4c0] rounded-sm p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                        <ImageIcon className="w-4 h-4 text-emerald-800" />
                        <span>সংবাদের ছবি / ফটো (Photo Upload & Crop)</span>
                      </label>
                      {(newsForm.imageUrl || newsForm.croppedImageUrl) && (
                        <button
                          type="button"
                          onClick={() =>
                            setNewsForm({ ...newsForm, imageUrl: '', croppedImageUrl: '' })
                          }
                          className="text-xs text-red-600 hover:text-red-800 font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>ছবি মুছে ফেলুন</span>
                        </button>
                      )}
                    </div>

                    {newsForm.imageUrl || newsForm.croppedImageUrl ? (
                      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 bg-emerald-50/50 p-3 rounded-md border border-emerald-200">
                        <div className="w-full sm:w-56 aspect-video rounded overflow-hidden bg-[#0e2a20] border border-emerald-300 flex-none relative group shadow-2xs flex items-center justify-center">
                          <img
                            src={newsForm.croppedImageUrl || newsForm.imageUrl}
                            alt=""
                            aria-hidden="true"
                            className="absolute inset-0 w-full h-full object-cover blur-md scale-110 opacity-50 pointer-events-none"
                          />
                          <img
                            src={newsForm.croppedImageUrl || newsForm.imageUrl}
                            alt="News Preview"
                            className="relative z-10 w-full h-full object-contain"
                          />
                        </div>
                        <div className="flex-1 space-y-2">
                          <p className="text-xs font-semibold text-emerald-950 flex items-center gap-1">
                            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                            <span>
                              {newsForm.croppedImageUrl
                                ? 'কার্ড প্রিভিউ ক্রপ করা হয়েছে এবং সম্পূর্ণ ছবি সংরক্ষিত আছে!'
                                : 'ছবি সফলভাবে সংযুক্ত হয়েছে!'}
                            </span>
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setCropModalSrc(
                                  newsForm.imageUrl || newsForm.croppedImageUrl || null
                                )
                              }
                              className="px-3 py-1.5 bg-[#12432f] text-white text-xs font-bold rounded cursor-pointer hover:bg-[#1a5d42] flex items-center gap-1 transition-colors shadow-2xs"
                            >
                              <Crop className="w-3.5 h-3.5 text-[#c89b3c]" />
                              <span>ছবি ক্রপ / ফ্রেম ঠিক করুন</span>
                            </button>
                            <label className="px-3 py-1.5 bg-white border border-emerald-400 text-emerald-900 text-xs font-bold rounded cursor-pointer hover:bg-emerald-100 flex items-center gap-1 transition-colors shadow-2xs">
                              <Upload className="w-3.5 h-3.5" />
                              <span>নতুন ছবি দিন</span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={handleNewsPhotoUpload}
                                className="hidden"
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() =>
                                setNewsForm({ ...newsForm, imageUrl: '', croppedImageUrl: '' })
                              }
                              className="px-3 py-1.5 bg-white border border-red-300 text-red-700 text-xs font-bold rounded cursor-pointer hover:bg-red-50 flex items-center gap-1 transition-colors shadow-2xs"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>মুছুন</span>
                            </button>
                          </div>
                          <p className="text-[11px] text-gray-600">
                            হোমপেজ ও সংবাদের তালিকায় ক্রপ করা ফ্রেমটি দেখাবে এবং সংবাদটি ওপেন করলে{' '}
                            <strong>সম্পূর্ণ মূল ছবিটি</strong> প্রদর্শিত হবে।
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <label className="border-2 border-dashed border-emerald-300 hover:border-emerald-600 bg-emerald-50/40 hover:bg-emerald-50/80 rounded-md p-4 flex flex-col items-center justify-center cursor-pointer transition-all">
                          <Upload className="w-7 h-7 text-emerald-800 mb-1" />
                          <span className="text-xs sm:text-sm font-bold text-emerald-950">
                            ডিভাইস (কম্পিউটার বা মোবাইল) থেকে ছবি নির্বাচন ও ক্রপ করুন
                          </span>
                          <span className="text-[11px] text-gray-500 mt-0.5">
                            JPG, PNG, WebP ছবি নির্বাচন করলেই প্রয়োজনমতো ক্রপ করার অপশন আসবে
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleNewsPhotoUpload}
                            className="hidden"
                          />
                        </label>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-gray-400 whitespace-nowrap">অথবা অনলাইন লিংক:</span>
                          <input
                            type="text"
                            value={newsForm.imageUrl || ''}
                            onChange={(e) =>
                              setNewsForm({
                                ...newsForm,
                                imageUrl: e.target.value,
                                croppedImageUrl: '',
                              })
                            }
                            placeholder="ছবির ওয়েব লিঙ্ক (https://...)"
                            className="flex-1 px-3 py-1.5 text-xs border border-[#dcd4c0] rounded-xs bg-white focus:outline-emerald-800"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-bold text-gray-800">
                        সংবাদের পূর্ণ বিবরণ * (নিউজরুম রিচ টেক্সট এডিটর)
                      </label>
                      <span className="text-[11px] text-emerald-800 font-medium">
                        বোল্ড, ইটালিক, সাইজ, তালিকা, উদ্ধৃতি ও লিংক যুক্ত করা যাবে
                      </span>
                    </div>
                    <NewsRichTextEditor
                      value={newsForm.content || ''}
                      onChange={(html) => {
                        if (newsContentError) setNewsContentError(null);
                        setNewsForm((prev) => ({ ...prev, content: html }));
                      }}
                    />
                    {newsContentError && (
                      <p className="text-xs text-red-600 font-bold mt-1.5 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" />
                        <span>{newsContentError}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddingNews(false);
                        setEditingNewsId(null);
                      }}
                      className="btn btn-outline text-xs py-2 px-4"
                    >
                      বাতিল
                    </button>
                    <button type="submit" className="btn btn-gold text-xs py-2 px-6">
                      প্রকাশ করুন
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* News List */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {sortItemsByDate<NewsItem>(data.newsItems || []).map((item) => (
                <div
                  key={item.id}
                  className="bg-white border border-[#dcd4c0] p-4 rounded-sm flex flex-col justify-between shadow-xs gap-3"
                >
                  <div className="flex gap-3 items-start">
                    {item.croppedImageUrl || item.imageUrl ? (
                      <div className="w-20 h-20 rounded overflow-hidden flex-none bg-gray-100 border border-gray-200 shadow-2xs">
                        <img
                          src={item.croppedImageUrl || item.imageUrl}
                          alt={item.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="w-20 h-20 rounded flex-none bg-emerald-50/80 border border-emerald-200 flex flex-col items-center justify-center text-emerald-800">
                        <ImageIcon className="w-6 h-6 opacity-60" />
                        <span className="text-[10px] text-emerald-900 mt-1 font-medium">ছবি নেই</span>
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                        <span className="bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded font-bold text-[11px]">
                          {item.category}
                        </span>
                        <span>📅 {item.date}</span>
                      </div>
                      <h4 className="font-bold text-sm sm:text-base text-[#12432f] mb-1 line-clamp-1">
                        {item.title}
                      </h4>
                      <p className="text-xs text-gray-600 line-clamp-2">
                        {item.excerpt || stripHtmlToPlainText(item.content)}
                      </p>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-[#dcd4c0] flex items-center justify-between">
                    <span className="text-[11px] text-gray-400">
                      লেখক: {item.author || 'শাখা মিডিয়া'}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNewsId(item.id);
                          setIsAddingNews(false);
                          setNewsForm(item);
                          window.scrollTo({ top: 120, behavior: 'smooth' });
                        }}
                        className="p-2 text-emerald-800 hover:bg-emerald-50 active:bg-emerald-100 rounded-md cursor-pointer transition-colors"
                        title="সম্পাদনা"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteNews(item.id)}
                        className="p-2 text-red-600 hover:bg-red-50 active:bg-red-100 rounded-md cursor-pointer transition-colors"
                        title="মুছুন"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================= TAB 5: President's Speech ================= */}
        {activeTab === 'president' && (
          <div className="bg-white border border-[#dcd4c0] p-6 rounded-sm shadow-xs space-y-6">
            <h3 className="text-lg font-bold text-[#12432f] border-b border-[#dcd4c0] pb-2">
              শাখা সভাপতির বাণী ও পরিচিতি পরিবর্তন
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Leader Photo Upload */}
              <div className="flex flex-col items-center justify-center p-6 border border-[#dcd4c0] rounded-sm bg-[#faf7f0]">
                <div className="w-32 h-32 rounded-full overflow-hidden border-4 border-[#c89b3c] mb-4 bg-emerald-950 flex items-center justify-center text-[#c89b3c]">
                  {data.presidentInfo.photoUrl ? (
                    <img
                      src={data.presidentInfo.photoUrl}
                      alt={data.presidentInfo.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className="w-16 h-16" />
                  )}
                </div>
                <label className="btn btn-outline text-xs py-1.5 px-3 cursor-pointer">
                  <Upload className="w-3.5 h-3.5 mr-1" />
                  <span>ছবি পরিবর্তন করুন</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
                <span className="text-[11px] text-gray-500 mt-2 text-center">
                  আপনার ডিভাইস থেকে ছবি নির্বাচন করুন (অটো সেভ হবে)
                </span>
              </div>

              {/* Leader Details Form */}
              <div className="md:col-span-2 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    নেতৃত্বের নাম *
                  </label>
                  <input
                    type="text"
                    value={data.presidentInfo.name}
                    onChange={(e) => handlePresidentUpdate('name', e.target.value)}
                    className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    পদবি
                  </label>
                  <input
                    type="text"
                    value={data.presidentInfo.designation}
                    onChange={(e) => handlePresidentUpdate('designation', e.target.value)}
                    className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    হোমপেজের মূল বাণী (Speech) *
                  </label>
                  <textarea
                    rows={4}
                    value={data.presidentInfo.speech}
                    onChange={(e) => handlePresidentUpdate('speech', e.target.value)}
                    className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    বিস্তারিত পরিচিতি / বায়ো (Extended Bio)
                  </label>
                  <textarea
                    rows={3}
                    value={data.presidentInfo.extendedBio || ''}
                    onChange={(e) => handlePresidentUpdate('extendedBio', e.target.value)}
                    className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 6: Committee Members Management ================= */}
        {activeTab === 'committee' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-[#12432f]">
                  সাংগঠনিক কাঠামো ও শাখা পরিষদ দায়িত্বশীল তালিকা ব্যবস্থাপনা
                </h3>
                <p className="text-xs text-gray-500">
                  সান্তাহার সরকারি কলেজ শাখার দায়িত্বশীলদের তথ্য, পদবি, বিভাগ ও যোগাযোগের ফোন নম্বর যোগ, সম্পাদনা ও সাজান
                </p>
              </div>
              <button
                onClick={() => {
                  setIsAddingCommittee(true);
                  setEditingCommitteeId(null);
                  setCommitteeForm({
                    department: 'সান্তাহার সরকারি কলেজ',
                    session: '২০২৩-২৪',
                    isHidden: false,
                  });
                }}
                className="btn btn-gold text-xs py-2 px-3.5 flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>নতুন দায়িত্বশীল যুক্ত করুন</span>
              </button>
            </div>

            {/* Master Section Visibility Setting */}
            <div className={`p-4 rounded-sm border transition-all ${
              data.hideCommitteeSection
                ? 'bg-amber-50/90 border-amber-300 text-amber-950'
                : 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
            }`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className={`p-2 rounded-full flex-none mt-0.5 ${
                    data.hideCommitteeSection ? 'bg-amber-200 text-amber-800' : 'bg-emerald-200 text-emerald-800'
                  }`}>
                    {data.hideCommitteeSection ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </div>
                  <div>
                    <h4 className="font-bold text-sm sm:text-base">
                      {data.hideCommitteeSection
                        ? 'ওয়েবসাইটে "শাখা পরিষদ ও বিভাগীয় দায়িত্বশীল তালিকা" সেকশনটি লুকানো (Hidden) আছে'
                        : 'ওয়েবসাইটে "শাখা পরিষদ ও বিভাগীয় দায়িত্বশীল তালিকা" সেকশনটি প্রদর্শিত (Visible) আছে'}
                    </h4>
                    <p className="text-xs text-gray-600 mt-0.5">
                      {data.hideCommitteeSection
                        ? 'বর্তমানে সাধারণ ভিজিটররা ওয়েবসাইটে সাংগঠনিক কাঠামোর কোনো তালিকা দেখতে পাবেন না।'
                        : 'বর্তমানে ওয়েবসাইটের "সাংগঠনিক কাঠামো" পৃষ্ঠায় শুধুমাত্র দৃশ্যমান দায়িত্বশীলদের দেখা যাবে।'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleToggleHideCommitteeSection(!data.hideCommitteeSection)}
                  className={`px-3.5 py-2 rounded-xs font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-colors whitespace-nowrap ${
                    data.hideCommitteeSection
                      ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                      : 'bg-amber-600 hover:bg-amber-700 text-white'
                  }`}
                >
                  {data.hideCommitteeSection ? (
                    <>
                      <Eye className="w-4 h-4" />
                      <span>ওয়েবসাইটে পুনরায় প্রদর্শন করুন</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-4 h-4" />
                      <span>সম্পূর্ণ তালিকা ওয়েবসাইটে লুকান</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Committee Add/Edit Form */}
            {(isAddingCommittee || editingCommitteeId) && (
              <div className="bg-white border-2 border-[#12432f] p-6 rounded-sm shadow-md">
                <div className="flex items-center justify-between pb-3 border-b border-[#dcd4c0] mb-4">
                  <h4 className="font-bold text-base text-[#12432f]">
                    {editingCommitteeId ? 'দায়িত্বশীলের তথ্য সম্পাদনা' : 'নতুন দায়িত্বশীল যোগ করুন'}
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingCommittee(false);
                      setEditingCommitteeId(null);
                      setCommitteeForm({});
                    }}
                    className="text-xs text-gray-500 hover:text-gray-800"
                  >
                    ✕ বাতিল
                  </button>
                </div>

                <form onSubmit={handleSaveCommitteeMember} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">
                        দায়িত্বশীলের পূর্ণ নাম *
                      </label>
                      <input
                        type="text"
                        required
                        value={committeeForm.name || ''}
                        onChange={(e) => setCommitteeForm({ ...committeeForm, name: e.target.value })}
                        placeholder="উদা: আবু বকর সিদ্দিক"
                        className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">
                        সাংগঠনিক পদবি *
                      </label>
                      <input
                        type="text"
                        required
                        value={committeeForm.designation || ''}
                        onChange={(e) => setCommitteeForm({ ...committeeForm, designation: e.target.value })}
                        placeholder="উদা: সভাপতি / সেক্রেটারি / বায়তুলমাল সম্পাদক"
                        className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs"
                      />
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {['সভাপতি', 'সেক্রেটারি', 'বায়তুলমাল সম্পাদক', 'অফিস ও প্রচার সম্পাদক', 'এইচএসসি সমন্বয়ক', 'ডিগ্রি সমন্বয়ক', 'অনার্স সমন্বয়ক', 'দাওয়াহ সম্পাদক', 'সাহিত্য ও প্রকাশনা সম্পাদক'].map((desig) => (
                          <button
                            type="button"
                            key={desig}
                            onClick={() => setCommitteeForm({ ...committeeForm, designation: desig })}
                            className="text-[10px] bg-gray-100 hover:bg-emerald-100 text-gray-700 hover:text-emerald-900 px-1.5 py-0.5 rounded border border-gray-200"
                          >
                            + {desig}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">
                        বিভাগ / বিষয় / শ্রেণি *
                      </label>
                      <input
                        type="text"
                        required
                        value={committeeForm.department || ''}
                        onChange={(e) => setCommitteeForm({ ...committeeForm, department: e.target.value })}
                        placeholder="উদা: বাংলা বিভাগ (অনার্স) / ডিগ্রি (পাস) / এইচএসসি (বিজ্ঞান)"
                        className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">
                        সেশন / শিক্ষাবর্ষ
                      </label>
                      <input
                        type="text"
                        value={committeeForm.session || ''}
                        onChange={(e) => setCommitteeForm({ ...committeeForm, session: e.target.value })}
                        placeholder="উদা: ২০২০-২১ / ২০২৩-২৪"
                        className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">
                        মোবাইল নম্বর (যোগাযোগ)
                      </label>
                      <input
                        type="text"
                        value={committeeForm.phone || ''}
                        onChange={(e) => setCommitteeForm({ ...committeeForm, phone: e.target.value })}
                        placeholder="উদা: ০১৭xxxxxxxx"
                        className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">
                        ইমেইল (ঐচ্ছিক)
                      </label>
                      <input
                        type="email"
                        value={committeeForm.email || ''}
                        onChange={(e) => setCommitteeForm({ ...committeeForm, email: e.target.value })}
                        placeholder="উদা: member@gmail.com"
                        className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs"
                      />
                    </div>
                  </div>

                  {/* Photo upload / URL */}
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      দায়িত্বশীলের ছবি (ঐচ্ছিক)
                    </label>
                    <div className="flex items-center gap-3">
                      {committeeForm.photoUrl ? (
                        <div className="w-12 h-12 rounded-full overflow-hidden border border-[#c89b3c]">
                          <img src={committeeForm.photoUrl} alt="Preview" className="w-full h-full object-cover" />
                        </div>
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center text-gray-400 border border-dashed border-gray-300">
                          <User className="w-6 h-6" />
                        </div>
                      )}
                      <label className="btn btn-outline text-xs py-1.5 px-3 cursor-pointer">
                        <Upload className="w-3.5 h-3.5 mr-1" />
                        <span>ডিভাইস থেকে ছবি আপলোড</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleMemberPhotoUpload}
                          className="hidden"
                        />
                      </label>
                      {committeeForm.photoUrl && (
                        <button
                          type="button"
                          onClick={() => setCommitteeForm({ ...committeeForm, photoUrl: '' })}
                          className="text-xs text-red-600 hover:underline"
                        >
                          ছবি সরান
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#dcd4c0]">
                    <label className="flex items-center gap-2 cursor-pointer bg-gray-50 p-2.5 rounded border border-gray-200 hover:bg-gray-100/70 transition-colors">
                      <input
                        type="checkbox"
                        checked={!!committeeForm.isHidden}
                        onChange={(e) => setCommitteeForm({ ...committeeForm, isHidden: e.target.checked })}
                        className="w-4 h-4 text-emerald-700 rounded border-gray-300 focus:ring-emerald-600"
                      />
                      <span className="text-xs font-bold text-gray-800">
                        🙈 এই দায়িত্বশীলকে সাময়িকভাবে ওয়েবসাইটে লুকিয়ে রাখুন (লিস্টে থাকবে কিন্তু ওয়েবসাইটে প্রদর্শন হবে না)
                      </span>
                    </label>
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t border-[#dcd4c0]">
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddingCommittee(false);
                        setEditingCommitteeId(null);
                        setCommitteeForm({});
                      }}
                      className="btn text-xs py-2 px-3 border border-gray-300 hover:bg-gray-50"
                    >
                      বাতিল
                    </button>
                    <button type="submit" className="btn btn-gold text-xs py-2 px-4 flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      <span>{editingCommitteeId ? 'পরিবর্তন সংরক্ষণ করুন' : 'দায়িত্বশীল যুক্ত করুন'}</span>
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Committee Members List */}
            <div className="bg-white border border-[#dcd4c0] rounded-sm overflow-hidden shadow-xs">
              <div className="p-4 bg-[#faf7f0] border-b border-[#dcd4c0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-[#12432f]">
                      বর্তমান দায়িত্বশীলবৃন্দ ({data.committeeMembers.length} জন)
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold border border-emerald-200">
                      দৃশ্যমান: {data.committeeMembers.filter((m) => !m.isHidden).length} জন
                    </span>
                    {data.committeeMembers.some((m) => m.isHidden) && (
                      <span className="text-[11px] px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold border border-amber-200">
                        লুকানো: {data.committeeMembers.filter((m) => m.isHidden).length} জন
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-gray-500 block mt-0.5">
                    প্রতিটি সদস্যের পাশের "লুকানো/দৃশ্যমান" বাটনে ক্লিক করে তাৎক্ষণিক হাইড বা আন-হাইড করুন
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleHideAllMembers(true)}
                    className="text-xs px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded flex items-center gap-1 font-medium transition-colors cursor-pointer"
                    title="সবাইকে সাময়িকভাবে লুকান"
                  >
                    <EyeOff className="w-3.5 h-3.5 text-amber-700" />
                    <span>সবাইকে লুকান</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleHideAllMembers(false)}
                    className="text-xs px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded flex items-center gap-1 font-medium transition-colors cursor-pointer"
                    title="সবাইকে দৃশ্যমান করুন"
                  >
                    <Eye className="w-3.5 h-3.5 text-emerald-700" />
                    <span>সবাইকে দেখান</span>
                  </button>
                </div>
              </div>

              {data.committeeMembers.length === 0 ? (
                <div className="p-8 text-center text-gray-500 text-sm">
                  কোনো দায়িত্বশীল যোগ করা হয়নি। উপরে "নতুন দায়িত্বশীল যুক্ত করুন" বাটনে ক্লিক করুন।
                </div>
              ) : (
                <div className="divide-y divide-[#dcd4c0]">
                  {data.committeeMembers.map((member, index) => (
                    <div
                      key={member.id}
                      className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                        member.isHidden ? 'bg-amber-50/40 border-l-4 border-l-amber-500' : 'hover:bg-gray-50/70'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex flex-col gap-1 items-center justify-center text-gray-400 mr-1">
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => handleMoveCommitteeMember(index, 'up')}
                            className="p-0.5 hover:text-emerald-800 disabled:opacity-30"
                            title="উপরে নিন"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-[10px] font-bold text-gray-400">#{index + 1}</span>
                          <button
                            type="button"
                            disabled={index === data.committeeMembers.length - 1}
                            onClick={() => handleMoveCommitteeMember(index, 'down')}
                            className="p-0.5 hover:text-emerald-800 disabled:opacity-30"
                            title="নিচে নিন"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {member.photoUrl ? (
                          <img
                            src={member.photoUrl}
                            alt={member.name}
                            className={`w-11 h-11 rounded-full object-cover border flex-none ${
                              member.isHidden ? 'border-amber-400 opacity-70' : 'border-[#c89b3c]'
                            }`}
                          />
                        ) : (
                          <div
                            className={`w-11 h-11 rounded-full flex items-center justify-center font-bold text-base border flex-none ${
                              member.isHidden
                                ? 'bg-amber-100 text-amber-800 border-amber-300'
                                : 'bg-[#e5efe8] text-[#12432f] border-[#c89b3c]/40'
                            }`}
                          >
                            {member.name.charAt(0)}
                          </div>
                        )}

                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className={`font-bold text-sm ${member.isHidden ? 'text-gray-600' : 'text-[#12432f]'}`}>
                              {member.name}
                            </h4>
                            <span className="text-xs font-semibold px-2 py-0.5 bg-amber-100 text-amber-900 rounded-xs">
                              {member.designation}
                            </span>
                            {member.isHidden ? (
                              <span className="text-[10px] font-bold px-2 py-0.5 bg-amber-200/80 text-amber-900 rounded-xs flex items-center gap-1 border border-amber-300">
                                <EyeOff className="w-3 h-3 text-amber-700" />
                                <span>লুকানো (Hidden)</span>
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-xs flex items-center gap-1 border border-emerald-200">
                                <Eye className="w-3 h-3 text-emerald-700" />
                                <span>দৃশ্যমান</span>
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-gray-600 flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
                            <span>{member.department}</span>
                            {member.session && <span>• সেশন: {member.session}</span>}
                            {member.phone && (
                              <span className="text-emerald-800 font-medium flex items-center gap-1.5">
                                <span>📞 {member.phone}</span>
                                {(data.generalSettings.hideCommitteePhone || data.generalSettings.hideContactPhone) && (
                                  <span className="text-[10px] text-amber-800 bg-amber-100 border border-amber-200 px-1.5 py-0.5 rounded font-semibold">
                                    (ওয়েবসাইটে গোপন)
                                  </span>
                                )}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <button
                          type="button"
                          onClick={() => handleToggleHideMember(member.id)}
                          className={`p-1.5 rounded border text-xs flex items-center gap-1 transition-colors cursor-pointer ${
                            member.isHidden
                              ? 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200'
                              : 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                          }`}
                          title={member.isHidden ? 'ওয়েবসাইটে দৃশ্যমান করুন' : 'ওয়েবসাইটে লুকিয়ে রাখুন'}
                        >
                          {member.isHidden ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5 text-amber-700" />
                              <span className="font-semibold">লুকানো (হাইড)</span>
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5 text-emerald-700" />
                              <span className="font-semibold">দৃশ্যমান</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingCommitteeId(member.id);
                            setIsAddingCommittee(false);
                            setCommitteeForm(member);
                          }}
                          className="p-1.5 text-emerald-800 hover:bg-emerald-50 rounded border border-emerald-200 text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>সম্পাদনা</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCommitteeMember(member.id)}
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded border border-red-200 text-xs flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>মুছুন</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 7: Submissions Viewer ================= */}
        {activeTab === 'submissions' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-[#12432f]">
                  অনলাইনে জমা হওয়া সমর্থক ও শিক্ষাবৃত্তি আবেদন
                </h3>
                <p className="text-xs text-gray-500">
                  শিক্ষার্থীদের পূরণকৃত ফরমসমূহ এবং সরাসরি এক্সেল বা সিএসভি ডাউনলোড
                </p>
              </div>
              <button
                onClick={exportSupportersCsv}
                className="btn btn-gold text-xs py-2 px-3.5 flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                <span>সমর্থক তালিকা এক্সপোর্ট (CSV/Excel)</span>
              </button>
            </div>

            {/* Supporter Submissions Table */}
            <div className="bg-white border border-[#dcd4c0] rounded-sm overflow-hidden shadow-xs">
              <div className="p-3 bg-[#faf7f0] border-b border-[#dcd4c0] font-bold text-sm text-[#12432f] flex justify-between">
                <span>সমর্থক ফরম আবেদনসমূহ ({data.supporterSubmissions?.length || 0})</span>
              </div>
              {data.supporterSubmissions?.length === 0 ? (
                <div className="p-8 text-center text-gray-400 text-sm">
                  এখনো কোনো সমর্থক ফরম জমা পড়েনি।
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-gray-100 text-gray-700 border-b border-[#dcd4c0]">
                        <th className="p-3">তারিখ</th>
                        <th className="p-3">নাম ও মোবাইল</th>
                        <th className="p-3">শ্রেণি ও বিভাগ</th>
                        <th className="p-3">রোল</th>
                        <th className="p-3">রক্তের গ্রুপ</th>
                        <th className="p-3">ঠিকানা</th>
                        <th className="p-3">স্ট্যাটাস</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#dcd4c0]">
                      {data.supporterSubmissions.map((sub) => (
                        <tr key={sub.id} className="hover:bg-gray-50">
                          <td className="p-3 text-gray-500 whitespace-nowrap">{sub.submittedAt}</td>
                          <td className="p-3">
                            <strong className="text-[#12432f] block text-sm">{sub.nameBn}</strong>
                            <span className="text-gray-600">{sub.phone}</span>
                          </td>
                          <td className="p-3">
                            <div>{sub.classOrYear}</div>
                            <div className="text-gray-500">{sub.department}</div>
                          </td>
                          <td className="p-3 font-semibold">{sub.collegeRoll}</td>
                          <td className="p-3 font-bold text-rose-700">{sub.bloodGroup}</td>
                          <td className="p-3 text-gray-600 max-w-xs">{sub.presentAddress}</td>
                          <td className="p-3">
                            <select
                              value={sub.status}
                              onChange={(e) =>
                                handleUpdateSupporterStatus(sub.id, e.target.value)
                              }
                              className={`px-2 py-1 rounded text-xs font-bold border ${
                                sub.status === 'সদস্যভুক্ত'
                                  ? 'bg-green-50 text-green-800 border-green-300'
                                  : sub.status === 'যাচাইকৃত'
                                  ? 'bg-blue-50 text-blue-800 border-blue-300'
                                  : 'bg-amber-50 text-amber-800 border-amber-300'
                              }`}
                            >
                              <option value="নতুন">নতুন</option>
                              <option value="যাচাইকৃত">যাচাইকৃত</option>
                              <option value="সদস্যভুক্ত">সদস্যভুক্ত</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Scholarship Submissions Table */}
            <div className="bg-white border border-[#dcd4c0] rounded-sm overflow-hidden shadow-xs">
              <div className="p-3 bg-[#faf7f0] border-b border-[#dcd4c0] font-bold text-sm text-[#12432f]">
                <span>শিক্ষাবৃত্তি আবেদনসমূহ ({data.scholarshipSubmissions?.length || 0})</span>
              </div>
              {data.scholarshipSubmissions?.length === 0 ? (
                <div className="p-8 text-center text-gray-400 text-sm">
                  এখনো কোনো শিক্ষাবৃত্তি আবেদন জমা পড়েনি।
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-gray-100 text-gray-700 border-b border-[#dcd4c0]">
                        <th className="p-3">তারিখ</th>
                        <th className="p-3">আবেদনকারীর নাম</th>
                        <th className="p-3">রোল ও বিভাগ</th>
                        <th className="p-3">জিপিএ ও আয়</th>
                        <th className="p-3">আবেদনের কারণ</th>
                        <th className="p-3">মোবাইল</th>
                        <th className="p-3">স্ট্যাটাস</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#dcd4c0]">
                      {data.scholarshipSubmissions.map((sch) => (
                        <tr key={sch.id} className="hover:bg-gray-50">
                          <td className="p-3 whitespace-nowrap">{sch.submittedAt}</td>
                          <td className="p-3 font-bold text-[#12432f]">{sch.applicantName}</td>
                          <td className="p-3">
                            <div>{sch.department}</div>
                            <div>রোল: {sch.collegeRoll}</div>
                          </td>
                          <td className="p-3">
                            <div>জিপিএ: {sch.gpa || '-'}</div>
                            <div className="text-gray-500">{sch.familyIncome || '-'}</div>
                          </td>
                          <td className="p-3 max-w-xs">{sch.reason}</td>
                          <td className="p-3 font-semibold">{sch.phone}</td>
                          <td className="p-3 font-bold text-amber-800">{sch.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Contact Messages */}
            <div className="bg-white border border-[#dcd4c0] p-6 rounded-sm shadow-xs">
              <div className="flex items-center justify-between mb-4 border-b border-[#dcd4c0] pb-2">
                <h3 className="text-lg font-bold text-[#12432f] flex items-center gap-2">
                  <MessageSquare className="w-5 h-5 text-[#c89b3c]" />
                  <span>পরামর্শ ও বার্তা প্রাপ্তি তালিকা ({data.contactMessages?.length || 0})</span>
                </h3>
              </div>

              {(!data.contactMessages || data.contactMessages.length === 0) ? (
                <div className="text-center py-6 text-gray-500 text-xs">
                  এখনো কোনো বার্তা বা পরামর্শ জমা পড়েনি
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-gray-100 text-gray-700 border-b border-[#dcd4c0]">
                        <th className="p-3">তারিখ</th>
                        <th className="p-3">প্রেরকের নাম</th>
                        <th className="p-3">যোগাযোগ</th>
                        <th className="p-3">বিষয়</th>
                        <th className="p-3">বার্তা বিবরণ</th>
                        <th className="p-3 text-right">অ্যাকশন</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#dcd4c0]">
                      {data.contactMessages.map((msg) => (
                        <tr key={msg.id} className="hover:bg-gray-50">
                          <td className="p-3 whitespace-nowrap text-gray-500">{msg.submittedAt}</td>
                          <td className="p-3 font-bold text-[#12432f]">{msg.name}</td>
                          <td className="p-3">
                            <div className="font-semibold">{msg.phone || '-'}</div>
                            <div className="text-gray-500 text-[11px]">{msg.email || '-'}</div>
                          </td>
                          <td className="p-3 font-bold text-[#c89b3c]">{msg.subject || 'সাধারণ'}</td>
                          <td className="p-3 max-w-sm whitespace-pre-wrap">{msg.message}</td>
                          <td className="p-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                const filtered = (data.contactMessages || []).filter((m) => m.id !== msg.id);
                                const updated = { ...data, contactMessages: filtered };
                                onDataChange(updated);
                                saveSiteData(updated);
                              }}
                              className="text-red-500 hover:text-red-700 p-1 rounded"
                              title="মুছে ফেলুন"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 7: Firebase Cloud Database, Vercel Hosting & Legacy InfinityFree ================= */}
        {activeTab === 'infinityfree' && (
          <div className="space-y-6">
            {/* 1. Firebase Cloud Database Status & Actions (Primary for Vercel Hosting) */}
            <div className="bg-emerald-50 border-2 border-emerald-600/50 p-5 rounded-md shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-[#12432f] font-bold text-base">
                  <Cloud className="w-5 h-5 text-emerald-700" />
                  <span>ক্লাউড ডাটাবেজ সিস্টেম (Firebase Firestore — Vercel Ready)</span>
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold bg-emerald-600 text-white w-fit">
                  <span className="w-2 h-2 rounded-full bg-white animate-pulse"></span>
                  লাইভ ও সক্রিয় (Global Cloud)
                </span>
              </div>
              <p className="text-xs text-gray-700 leading-relaxed">
                Vercel হোস্টিংয়ে PHP/MySQL সার্ভিস সাপোর্ট করে না, তাই আপনার ওয়েবসাইটটি এখন স্থায়ীভাবে <strong>Firebase Firestore ক্লাউড ডাটাবেজের</strong> সাথে যুক্ত করা হয়েছে। এডমিন প্যানেল থেকে নতুন নোটিশ, PDF ফাইল, সংবাদ বা যেকোনো ফর্ম আপলোড/পরিবর্তন করার সাথে সাথে তা ক্লাউডে সেভ হয় এবং <code>sgcshibir.bond</code>-এ সব ভিজিটরের ডিভাইসে তৎক্ষণাৎ প্রদর্শিত হয়।
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleSyncToFirebase}
                  disabled={firebaseSyncing}
                  className="btn btn-primary text-xs py-2 px-4 flex items-center gap-1.5"
                >
                  <Upload className={`w-3.5 h-3.5 ${firebaseSyncing ? 'animate-spin' : ''}`} />
                  <span>{firebaseSyncing ? 'সিঙ্ক হচ্ছে...' : 'ক্লাউডে সব ডাটা পাঠান (Sync to Cloud)'}</span>
                </button>
                <button
                  type="button"
                  onClick={handlePullFromFirebase}
                  disabled={firebaseSyncing}
                  className="btn btn-outline text-xs py-2 px-4 flex items-center gap-1.5 bg-white"
                >
                  <Download className={`w-3.5 h-3.5 ${firebaseSyncing ? 'animate-spin' : ''}`} />
                  <span>{firebaseSyncing ? 'লোড হচ্ছে...' : 'ক্লাউড থেকে ডাটা আনুন (Load)'}</span>
                </button>
              </div>

              {firebaseSyncMsg && (
                <div
                  className={`p-3 rounded border text-xs flex items-center gap-2 ${
                    firebaseSyncMsg.success
                      ? 'bg-white border-emerald-400 text-emerald-900'
                      : 'bg-red-50 border-red-300 text-red-900'
                  }`}
                >
                  {firebaseSyncMsg.success ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  )}
                  <span>{firebaseSyncMsg.message}</span>
                </div>
              )}
            </div>

            {/* 2. Vercel Free Hosting & sgcshibir.bond Domain A-to-Z Guide */}
            <div className="bg-white border border-[#dcd4c0] p-6 rounded-sm shadow-xs space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#dcd4c0] pb-3">
                <div className="flex items-center gap-2.5">
                  <Globe className="w-5 h-5 text-[#c89b3c]" />
                  <h3 className="text-lg font-bold text-[#12432f]">
                    Vercel ফ্রি হোস্টিং ও কাস্টম ডোমেইন (<code>sgcshibir.bond</code>) সেটআপ গাইড
                  </h3>
                </div>
                <span className="text-[11px] font-mono bg-[#faf7f0] border border-[#dcd4c0] px-2.5 py-1 rounded text-[#12432f] font-bold">
                  Domain: sgcshibir.bond
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-gray-700">
                <div className="p-4 border-l-4 border-[#12432f] bg-[#faf7f0] space-y-1.5">
                  <h4 className="font-bold text-[#12432f] text-sm">ধাপ ১: Vercel এ প্রজেক্ট ডিপ্লয় করুন (১০০% ফ্রি)</h4>
                  <p className="leading-relaxed">
                    এই কোডটি GitHub-এ পুশ করে <a href="https://vercel.com/new" target="_blank" rel="noreferrer" className="text-emerald-700 underline font-semibold">vercel.com/new</a> থেকে ইম্পোর্ট করুন অথবা পিসিতে টার্মিনালে <code>npx vercel --prod</code> চালান।
                  </p>
                  <div className="bg-white p-2 rounded border border-[#dcd4c0] font-mono text-[11px] space-y-0.5 mt-1">
                    <div>Framework Preset: <strong>Vite</strong></div>
                    <div>Build Command: <strong>npm run build</strong></div>
                    <div>Output Directory: <strong>dist</strong></div>
                  </div>
                </div>

                <div className="p-4 border-l-4 border-[#c89b3c] bg-[#faf7f0] space-y-1.5">
                  <h4 className="font-bold text-[#12432f] text-sm">ধাপ ২: Vercel-এ <code>sgcshibir.bond</code> ডোমেইন যুক্ত করুন</h4>
                  <p className="leading-relaxed">
                    Vercel ড্যাশবোর্ডে আপনার প্রজেক্ট খুলে <strong>Settings → Domains</strong> এ যান এবং <code>sgcshibir.bond</code> লিখে <strong>Add</strong> করুন।
                  </p>
                  <p className="leading-relaxed text-emerald-800 font-medium">
                    Vercel স্বয়ংক্রিয়ভাবে আপনার ডোমেইনের জন্য ফ্রি SSL (HTTPS) সার্টিফিকেট এবং সব পেজের SPA রাউটিং চালু করে দেবে।
                  </p>
                </div>
              </div>

              {/* DNS Records Table */}
              <div className="space-y-2">
                <h4 className="font-bold text-[#12432f] text-xs">
                  ধাপ ৩: ডোমেইন প্রোভাইডারের DNS প্যানেলে নিচের ২টি রেকর্ড বসিয়ে দিন (<code>sgcshibir.bond</code>)
                </h4>
                <div className="overflow-x-auto border border-[#dcd4c0] rounded-sm">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#12432f] text-white">
                      <tr>
                        <th className="p-2.5">Type (ধরন)</th>
                        <th className="p-2.5">Name / Host</th>
                        <th className="p-2.5">Value / Target</th>
                        <th className="p-2.5">TTL</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#dcd4c0] bg-white font-mono">
                      <tr>
                        <td className="p-2.5 font-bold text-[#12432f]">A</td>
                        <td className="p-2.5">@</td>
                        <td className="p-2.5 font-bold select-all">76.76.21.21</td>
                        <td className="p-2.5 text-gray-500">Auto / 3600</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-bold text-[#12432f]">CNAME</td>
                        <td className="p-2.5">www</td>
                        <td className="p-2.5 font-bold select-all">cname.vercel-dns.com</td>
                        <td className="p-2.5 text-gray-500">Auto / 3600</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <p className="text-[11px] text-gray-500">
                  নোট: পূর্বের কোনো InfinityFree বা অন্য হোস্টিংয়ের A/CNAME রেকর্ড বা নেমসার্ভার থাকলে তা সরিয়ে আপনার ডোমেইন রেজিস্ট্রারের ডিফল্ট DNS-এ উপরের ২টি রেকর্ড বসালে ৫–৩০ মিনিটের মধ্যে <code>https://sgcshibir.bond</code> লাইভ হয়ে যাবে।
                </p>
              </div>
            </div>

            {/* 3. Legacy InfinityFree MySQL Settings (Collapsible Optional Section) */}
            <details className="bg-white border border-[#dcd4c0] rounded-sm shadow-xs group">
              <summary className="p-4 cursor-pointer font-bold text-sm text-[#12432f] flex items-center justify-between hover:bg-[#faf7f0]">
                <span className="flex items-center gap-2">
                  <HardDrive className="w-4 h-4 text-[#c89b3c]" />
                  <span>ঐচ্ছিক: লিগ্যাসি InfinityFree MySQL ও PHP হোস্টিং সেটিংস</span>
                </span>
                <span className="text-xs text-gray-500 font-normal">(Vercel ব্যবহার করলে এটির প্রয়োজন নেই)</span>
              </summary>
              <div className="p-5 pt-2 space-y-6 border-t border-[#dcd4c0]">
                {/* InfinityFree MySQL Database Active Status Banner */}
                <div className="bg-emerald-50 border border-emerald-600/40 p-4 rounded-md relative overflow-hidden">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
                    <div className="flex items-center gap-2 text-[#12432f] font-bold text-sm">
                      <HardDrive className="w-4 h-4 text-emerald-700" />
                      <span>ইনফিনিটি-ফ্রি MySQL ডাটাবেজ সিস্টেম (InfinityFree Database & API)</span>
                    </div>
                  </div>
              <p className="text-xs text-gray-700 leading-relaxed">
                আপনার ওয়েবসাইটটি এখন সম্পূর্ণভাবে <strong>InfinityFree MySQL ডাটাবেজ এবং PHP API (<code>{dbForm.apiUrl || '/api.php'}</code>)</strong>-এর মাধ্যমে পরিচালিত হচ্ছে। এডমিন প্যানেল থেকে যেকোনো নোটিশ, সংবাদ বা তথ্য পরিবর্তন করার সাথে সাথে তা সরাসরি আপনার InfinityFree ডাটাবেজে সংরক্ষিত হয় এবং যেকোনো ডিভাইস থেকে ভিজিট করলে সবাই তৎক্ষণাৎ হালনাগাদকৃত তথ্য দেখতে পায়।
              </p>
              <div className="mt-3 pt-3 border-t border-emerald-200/80 flex flex-wrap items-center justify-between text-[11px] text-emerald-900 gap-2">
                <span>ডাটাবেজ ইঞ্জিন: <strong>InfinityFree MySQL / PHP 8</strong></span>
                <span>API ব্রিজ ফাইল: <code>/api.php</code></span>
                <span className="font-semibold text-emerald-700">স্বয়ংক্রিয় সিঙ্ক: চালু ✓</span>
                <span>{dbForm.lastSync ? `সর্বশেষ আপডেট: ${dbForm.lastSync}` : ''}</span>
              </div>
            </div>

            {/* InfinityFree Deployment Quick Files Download */}
            <div className="bg-amber-50 border border-amber-300 p-4 rounded-md shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
                  <Download className="w-4 h-4 text-amber-700" />
                  <span>InfinityFree হোস্টিংয়ে ডাটাবেজ সচল করার ফাইলসমূহ (Ready-to-upload)</span>
                </div>
                <p className="text-xs text-amber-800">
                  আপনার দেওয়া MySQL ডাটাবেজ ক্রেডেনশিয়াল দিয়ে এই ফাইলগুলো তৈরি করা হয়েছে। ফাইলগুলো ডাউনলোড করে InfinityFree ফাইল ম্যানেজারের <strong>htdocs</strong> ফোল্ডারে আপলোড করুন:
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap shrink-0">
                <button
                  type="button"
                  onClick={handleDownloadApiPhp}
                  className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded text-xs font-bold flex items-center gap-1.5 shadow-xs"
                  title="api.php ফাইলটি ডাউনলোড করে htdocs ফোল্ডারে আপলোড করুন"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>api.php ডাউনলোড</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadDbConfigPhp}
                  className="px-3 py-1.5 bg-amber-700 hover:bg-amber-800 text-white rounded text-xs font-bold flex items-center gap-1.5 shadow-xs"
                  title="db_config.php ফাইলটি ডাউনলোড করে htdocs ফোল্ডারে আপলোড করুন"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>db_config.php ডাউনলোড</span>
                </button>
              </div>
            </div>

            {/* InfinityFree Database Configuration Form */}
            <div className="bg-white border border-[#dcd4c0] p-6 rounded-sm shadow-xs space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#dcd4c0] pb-3">
                <div className="flex items-center gap-2">
                  <Database className="w-5 h-5 text-[#c89b3c]" />
                  <h3 className="text-lg font-bold text-[#12432f]">
                    ইনফিনিটি-ফ্রি ডাটাবেজ তথ্য বসানোর পোর্টাল (Database Information Portal)
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleTestDbConnection}
                    disabled={testingDb}
                    className="btn btn-outline text-xs py-1.5 px-3 flex items-center gap-1.5 hover:bg-emerald-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${testingDb ? 'animate-spin' : ''}`} />
                    <span>{testingDb ? 'টেস্ট চলছে...' : '⚡ কানেকশন পরীক্ষা করুন'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveDbConfig()}
                    className="btn btn-primary text-xs py-1.5 px-3.5 flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>ডাটাবেজ তথ্য সেভ করুন</span>
                  </button>
                </div>
              </div>

              {/* Feedback messages */}
              {dbTestResult && (
                <div
                  className={`p-4 rounded-md border text-xs leading-relaxed flex items-start gap-3 ${
                    dbTestResult.success
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : 'bg-red-50 border-red-300 text-red-900'
                  }`}
                >
                  {dbTestResult.success ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1">
                    <p className="font-bold">{dbTestResult.message}</p>
                    {dbTestResult.details && (
                      <div className="text-[11px] opacity-80 space-y-0.5 font-mono">
                        {dbTestResult.details.host && <div>হোস্ট: {dbTestResult.details.host}</div>}
                        {dbTestResult.details.database && <div>ডাটাবেজ: {dbTestResult.details.database}</div>}
                        {dbTestResult.details.server && <div>সার্ভার: {dbTestResult.details.server}</div>}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {dbSyncResult && (
                <div
                  className={`p-3.5 rounded-md border text-xs flex items-center gap-2 ${
                    dbSyncResult.success
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'bg-amber-50 border-amber-300 text-amber-800'
                  }`}
                >
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{dbSyncResult.message}</span>
                </div>
              )}

              <form onSubmit={handleSaveDbConfig} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* API URL */}
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-[#12432f] mb-1">
                      ১. ডাটাবেজ API ব্রিজ URL (InfinityFree API Endpoint)
                    </label>
                    <input
                      type="text"
                      value={dbForm.apiUrl}
                      onChange={(e) => setDbForm({ ...dbForm, apiUrl: e.target.value })}
                      placeholder="/api.php অথবা https://sgcshibir.bond/api.php"
                      className="w-full text-xs p-2.5 border border-[#dcd4c0] rounded-sm bg-[#faf7f0] focus:ring-1 focus:ring-[#12432f] focus:outline-hidden font-mono"
                    />
                    <p className="text-[11px] text-gray-500 mt-1">
                      ওয়েবসাইটটি InfinityFree-তে আপলোড করা থাকলে এটি স্বাভাবিকভাবে <code>/api.php</code> রাখলেই চলবে। যদি অন্য কোনো সাবডোমেইনে থাকে, তবে পূর্ণাঙ্গ URL দিন (যেমন: <code>https://yourname.infinityfreeapp.com/api.php</code>)।
                    </p>
                  </div>

                  {/* MySQL Host */}
                  <div>
                    <label className="block text-xs font-bold text-[#12432f] mb-1">
                      ২. MySQL Hostname (হোস্টনেম)
                    </label>
                    <input
                      type="text"
                      value={dbForm.dbHost}
                      onChange={(e) => setDbForm({ ...dbForm, dbHost: e.target.value })}
                      placeholder="sql300.infinityfree.com"
                      className="w-full text-xs p-2.5 border border-[#dcd4c0] rounded-sm bg-[#faf7f0] focus:ring-1 focus:ring-[#12432f] focus:outline-hidden font-mono"
                    />
                    <p className="text-[11px] text-gray-500 mt-1">
                      InfinityFree কন্ট্রোল প্যানেলের <strong>MySQL Databases</strong> পেজে হোস্টনেম প্রদর্শিত থাকে (যেমন: <code>sql300.infinityfree.com</code> বা <code>sql105.infinityfree.com</code>)।
                    </p>
                  </div>

                  {/* MySQL Database Name */}
                  <div>
                    <label className="block text-xs font-bold text-[#12432f] mb-1">
                      ৩. MySQL Database Name (ডাটাবেজের নাম)
                    </label>
                    <input
                      type="text"
                      value={dbForm.dbName}
                      onChange={(e) => setDbForm({ ...dbForm, dbName: e.target.value })}
                      placeholder="epiz_31234567_sgcshibir"
                      className="w-full text-xs p-2.5 border border-[#dcd4c0] rounded-sm bg-[#faf7f0] focus:ring-1 focus:ring-[#12432f] focus:outline-hidden font-mono"
                    />
                    <p className="text-[11px] text-gray-500 mt-1">
                      আপনার তৈরি করা ডাটাবেজের সম্পূর্ণ নাম (যেমন: <code>epiz_XXXXXX_sgcshibir</code>)।
                    </p>
                  </div>

                  {/* MySQL Username */}
                  <div>
                    <label className="block text-xs font-bold text-[#12432f] mb-1">
                      ৪. MySQL Username (ইউজারনেম)
                    </label>
                    <input
                      type="text"
                      value={dbForm.dbUser}
                      onChange={(e) => setDbForm({ ...dbForm, dbUser: e.target.value })}
                      placeholder="epiz_31234567"
                      className="w-full text-xs p-2.5 border border-[#dcd4c0] rounded-sm bg-[#faf7f0] focus:ring-1 focus:ring-[#12432f] focus:outline-hidden font-mono"
                    />
                    <p className="text-[11px] text-gray-500 mt-1">
                      আপনার InfinityFree অ্যাকাউন্টের ইউজারনেম (যেমন: <code>epiz_31234567</code>)।
                    </p>
                  </div>

                  {/* MySQL Password */}
                  <div>
                    <label className="block text-xs font-bold text-[#12432f] mb-1">
                      ৫. MySQL Password (পাসওয়ার্ড)
                    </label>
                    <div className="relative">
                      <input
                        type={showDbPass ? 'text' : 'password'}
                        value={dbForm.dbPass}
                        onChange={(e) => setDbForm({ ...dbForm, dbPass: e.target.value })}
                        placeholder="InfinityFree vPanel এর পাসওয়ার্ড"
                        className="w-full text-xs p-2.5 border border-[#dcd4c0] rounded-sm bg-[#faf7f0] focus:ring-1 focus:ring-[#12432f] focus:outline-hidden pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowDbPass(!showDbPass)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                        title={showDbPass ? 'লুকান' : 'দেখুন'}
                      >
                        {showDbPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <p className="text-[11px] text-gray-500 mt-1">
                      আপনার InfinityFree হোস্টিং অ্যাকাউন্টের পাসওয়ার্ড (Control Panel Password)।
                    </p>
                  </div>
                </div>

                {/* Auto Sync Toggle & Actions */}
                <div className="pt-3 border-t border-[#dcd4c0] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={dbForm.autoSync}
                      onChange={(e) => setDbForm({ ...dbForm, autoSync: e.target.checked })}
                      className="rounded text-[#12432f] focus:ring-[#12432f] w-4 h-4"
                    />
                    <span className="text-xs text-gray-700 font-medium">
                      এডমিন প্যানেলে যেকোনো পরিবর্তন সেভ করার সাথে সাথে InfinityFree ডাটাবেজেও পাঠিয়ে দাও
                    </span>
                  </label>

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={handleSyncToInfinityFree}
                      disabled={syncingDb}
                      className="btn btn-outline text-xs py-2 px-3.5 flex items-center gap-1.5"
                      title="ওয়েবসাইটের বর্তমান ডাটা InfinityFree ডাটাবেজে আপলোড করুন"
                    >
                      <Upload className={`w-3.5 h-3.5 ${syncingDb ? 'animate-spin' : ''}`} />
                      <span>{syncingDb ? 'সিঙ্ক হচ্ছে...' : 'ডাটাবেজে ডাটা পাঠান'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handlePullFromInfinityFree}
                      disabled={pullingDb}
                      className="btn btn-outline text-xs py-2 px-3.5 flex items-center gap-1.5"
                      title="InfinityFree ডাটাবেজ থেকে ডাটা এনে ওয়েবসাইটে আপডেট করুন"
                    >
                      <Download className={`w-3.5 h-3.5 ${pullingDb ? 'animate-spin' : ''}`} />
                      <span>{pullingDb ? 'লোড হচ্ছে...' : 'ডাটাবেজ থেকে আনুন'}</span>
                    </button>
                  </div>
                </div>
              </form>
            </div>

            {/* Step-by-Step Practical Tutorial: How to create database in InfinityFree */}
            <div className="bg-white border border-[#dcd4c0] p-6 rounded-sm shadow-xs space-y-4">
              <div className="flex items-center gap-2 text-[#12432f] font-bold text-base border-b border-[#dcd4c0] pb-2">
                <BookOpen className="w-5 h-5 text-[#c89b3c]" />
                <span>InfinityFree-তে ৫ মিনিটে ফ্রি MySQL ডাটাবেজ তৈরি ও তথ্য সংগ্রহের সহজ নিয়ম</span>
              </div>

              <div className="space-y-4 text-xs text-gray-700">
                <div className="p-4 border-l-4 border-emerald-700 bg-emerald-50/50 rounded-r-sm">
                  <h4 className="font-bold text-[#12432f] text-sm mb-1">
                    ধাপ ১: InfinityFree কন্ট্রোল প্যানেল (cPanel) ওপেন করুন
                  </h4>
                  <p className="leading-relaxed">
                    প্রথমে <a href="https://app.infinityfree.com" target="_blank" rel="noreferrer" className="text-emerald-700 underline font-semibold">app.infinityfree.com</a> এ আপনার একাউন্টে লগইন করুন। আপনার ডোমেইনের একাউন্টে ক্লিক করে <strong>"Control Panel"</strong> (বা vPanel) বাটনে চাপ দিন।
                  </p>
                </div>

                <div className="p-4 border-l-4 border-emerald-700 bg-emerald-50/50 rounded-r-sm">
                  <h4 className="font-bold text-[#12432f] text-sm mb-1">
                    ধাপ ২: "MySQL Databases" অপশনে যান
                  </h4>
                  <p className="leading-relaxed">
                    কন্ট্রোল প্যানেলে নিচের দিকে স্ক্রোল করে <strong>"Databases"</strong> সেকশনে থাকা <strong>"MySQL Databases"</strong> আইকনে ক্লিক করুন।
                  </p>
                </div>

                <div className="p-4 border-l-4 border-emerald-700 bg-emerald-50/50 rounded-r-sm">
                  <h4 className="font-bold text-[#12432f] text-sm mb-1">
                    ধাপ ৩: নতুন ডাটাবেজ তৈরি করুন
                  </h4>
                  <p className="leading-relaxed">
                    সেখানে <strong>"Create New Database"</strong> ফিল্ডে যেকোনো নাম লিখুন (যেমন: <code>sgcshibir</code>)। এরপর পাশের <strong>"Create Database"</strong> বাটনে ক্লিক করলেই ডাটাবেজ তৈরি হয়ে যাবে।
                  </p>
                </div>

                <div className="p-4 border-l-4 border-emerald-700 bg-emerald-50/50 rounded-r-sm">
                  <h4 className="font-bold text-[#12432f] text-sm mb-1">
                    ধাপ ৪: ডাটাবেজের ৪টি তথ্য সংগ্রহ করুন
                  </h4>
                  <p className="leading-relaxed mb-2">
                    ডাটাবেজ তৈরি হওয়ার পর সেই পেজেই আপনি নিচের মতো তথ্য দেখতে পাবেন:
                  </p>
                  <ul className="list-disc pl-5 space-y-1 font-mono text-[11px] bg-white p-3 rounded border border-emerald-200">
                    <li><strong>MySQL Database Name:</strong> epiz_XXXXXX_sgcshibir (সম্পূর্ণ নাম)</li>
                    <li><strong>MySQL Hostname:</strong> sqlXXX.infinityfree.com (যেমন sql300.infinityfree.com)</li>
                    <li><strong>MySQL Username:</strong> epiz_XXXXXX</li>
                    <li><strong>MySQL Password:</strong> আপনার হোস্টিং অ্যাকাউন্টের পাসওয়ার্ড (vPanel পাসওয়ার্ড)</li>
                  </ul>
                </div>

                <div className="p-4 border-l-4 border-emerald-700 bg-emerald-50/50 rounded-r-sm">
                  <h4 className="font-bold text-[#12432f] text-sm mb-1">
                    ধাপ ৫: উপরের পোর্টালে তথ্যগুলো বসিয়ে সেভ করুন
                  </h4>
                  <p className="leading-relaxed">
                    সংগৃহীত তথ্যগুলো উপরের <strong>"ইনফিনিটি-ফ্রি ডাটাবেজ তথ্য বসানোর পোর্টাল"</strong>-এ পেস্ট করে <strong>"ডাটাবেজ তথ্য সেভ করুন"</strong> এবং <strong>"⚡ কানেকশন পরীক্ষা করুন"</strong> বাটনে চাপ দিলেই ডাটাবেজ কানেক্টেড হয়ে যাবে!
                  </p>
                </div>
              </div>
            </div>

            {/* Generated Config Files & Downloads */}
            <div className="bg-white border border-[#dcd4c0] p-6 rounded-sm shadow-xs space-y-4">
              <div className="flex items-center gap-2 text-[#12432f] font-bold text-base border-b border-[#dcd4c0] pb-2">
                <Download className="w-5 h-5 text-[#c89b3c]" />
                <span>তৈরিকৃত ফাইল ডাউনলোড ও কোড কপি জেনারেটর (Ready-made Files)</span>
              </div>
              <p className="text-xs text-gray-600 leading-relaxed">
                আপনার সুবিধার জন্য আমরা ইতিমধ্যে সমস্ত ফাইল প্রস্তুত করে রেখেছি। আপনি চাইলে সরাসরি এগুলো ডাউনলোড করে InfinityFree-র <code>htdocs</code> ফোল্ডারে পেস্ট করে দিতে পারেন:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleDownloadApiPhp}
                  className="btn btn-outline text-xs py-3 px-3 flex flex-col items-center justify-center gap-1.5 text-center border-dashed"
                >
                  <FileText className="w-5 h-5 text-emerald-700" />
                  <span className="font-bold">api.php ডাউনলোড</span>
                  <span className="text-[10px] text-gray-500">পিএইচপি ব্রিজ স্ক্রিপ্ট</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadGeneratedConfig}
                  className="btn btn-outline text-xs py-3 px-3 flex flex-col items-center justify-center gap-1.5 text-center border-dashed"
                >
                  <Key className="w-5 h-5 text-[#c89b3c]" />
                  <span className="font-bold">db_config.php ডাউনলোড</span>
                  <span className="text-[10px] text-gray-500">আপনার ক্রেডেনশিয়ালসহ ফাইল</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadDbSql}
                  className="btn btn-outline text-xs py-3 px-3 flex flex-col items-center justify-center gap-1.5 text-center border-dashed"
                >
                  <Database className="w-5 h-5 text-blue-700" />
                  <span className="font-bold">db_setup.sql ডাউনলোড</span>
                  <span className="text-[10px] text-gray-500">phpMyAdmin টেবিল স্কিমা</span>
                </button>
              </div>

              {/* PHP Snippet Preview */}
              <div className="mt-4 pt-3 border-t border-[#dcd4c0]">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-[#12432f]">
                    কাস্টম db_config.php কোড প্রিভিউ:
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const snippet = generatePhpConfigSnippet({
                        dbHost: dbForm.dbHost,
                        dbUser: dbForm.dbUser,
                        dbPass: dbForm.dbPass,
                        dbName: dbForm.dbName,
                      });
                      navigator.clipboard.writeText(snippet);
                      setCopiedSnippet(true);
                      setTimeout(() => setCopiedSnippet(false), 2500);
                    }}
                    className="text-xs text-emerald-700 hover:text-emerald-900 flex items-center gap-1 font-semibold"
                  >
                    {copiedSnippet ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedSnippet ? 'কপি হয়েছে!' : 'কোড কপি করুন'}</span>
                  </button>
                </div>
                <pre className="bg-[#12432f] text-emerald-100 p-3 rounded text-[11px] font-mono overflow-x-auto">
                  {generatePhpConfigSnippet({
                    dbHost: dbForm.dbHost,
                    dbUser: dbForm.dbUser,
                    dbPass: dbForm.dbPass ? '••••••••' : '',
                    dbName: dbForm.dbName,
                  })}
                </pre>
              </div>
            </div>

            {/* Existing Deployment Steps to InfinityFree Hosting */}
            <div className="bg-white border border-[#dcd4c0] p-6 rounded-sm shadow-xs">
              <div className="flex items-center gap-3 mb-3">
                <Server className="w-6 h-6 text-[#c89b3c]" />
                <h3 className="text-xl font-bold text-[#12432f]">
                  ইনফিনিটি-ফ্রি হোস্টিংয়ে সম্পূর্ণ ওয়েবসাইট ডিপ্লয় করার নিয়ম (Full Hosting Guide)
                </h3>
              </div>
              <p className="text-sm text-[#3a463f] leading-relaxed mb-6">
                আপনি এই ওয়েবসাইটটি <strong>InfinityFree</strong>-র আজীবন ফ্রি হোস্টিং প্ল্যানে সহজেই চালাতে পারবেন। নিচে দেওয়া ৫টি সহজ ধাপ অনুসরণ করে ফাইলগুলো আপলোড করলেই আপনার ওয়েবসাইট <code>sgcshibir.bond</code> বা ফ্রি সাবডোমেইনে লাইভ হয়ে যাবে।
              </p>

              <div className="space-y-6">
                <div className="p-4 border-l-4 border-[#12432f] bg-[#faf7f0]">
                  <h4 className="font-bold text-[#12432f] text-base mb-1">
                    ধাপ ১: InfinityFree-তে অ্যাকাউন্ট ও ডোমেইন সেটআপ
                  </h4>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    InfinityFree (app.infinityfree.com) এ লগইন করে একটি নতুন হোস্টিং অ্যাকাউন্ট খুলুন। সেখানে আপনার কাস্টম ডোমেইন <code>sgcshibir.bond</code> অথবা InfinityFree-র ফ্রি সাবডোমেইন (যেমন: <code>sgcshibir.free.nf</code>) যুক্ত করুন।
                  </p>
                </div>

                <div className="p-4 border-l-4 border-[#12432f] bg-[#faf7f0]">
                  <h4 className="font-bold text-[#12432f] text-base mb-1">
                    ধাপ ২: প্রজেক্টের স্ট্যাটিক ফাইল বিল্ড করা (Build Static Assets)
                  </h4>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    এই প্রজেক্টটিতে <code>npm run build</code> কমান্ড চালানো হয়েছে। এর ফলে <code>dist</code> ফোল্ডারের ভেতরে অপটিমাইজড <code>index.html</code>, <code>assets</code>, <code>api.php</code> ও <code>.htaccess</code> তৈরি হয়। এই ফাইলগুলো InfinityFree-র Apache সার্ভারের সাথে সম্পূর্ণ সামঞ্জস্যপূর্ণ।
                  </p>
                </div>

                <div className="p-4 border-l-4 border-[#12432f] bg-[#faf7f0]">
                  <h4 className="font-bold text-[#12432f] text-base mb-1">
                    ধাপ ৩: InfinityFree 'htdocs' ফোল্ডারে ফাইল আপলোড
                  </h4>
                  <p className="text-xs text-gray-600 leading-relaxed mb-2">
                    InfinityFree-র <strong>cPanel</strong> থেকে <strong>Online File Manager</strong> খুলুন অথবা <strong>FileZilla (FTP)</strong> ব্যবহার করুন:
                  </p>
                  <ul className="text-xs text-gray-600 space-y-1 list-disc pl-5">
                    <li>আপনার অ্যাকাউন্টের <code>htdocs</code> ফোল্ডারের ভেতরে প্রবেশ করুন।</li>
                    <li><code>dist</code> ফোল্ডারের ভেতরের সমস্ত ফাইল (যেমন: <code>index.html</code>, <code>api.php</code>, <code>assets</code>, <code>images</code>, <code>.htaccess</code>) <code>htdocs</code>-এর মূল রুটে আপলোড করুন।</li>
                  </ul>
                </div>

                <div className="p-4 border-l-4 border-[#12432f] bg-[#faf7f0]">
                  <h4 className="font-bold text-[#12432f] text-base mb-1">
                    ধাপ ৪: Apache URL রাউটিং (.htaccess ফাইল)
                  </h4>
                  <p className="text-xs text-gray-600 leading-relaxed mb-2">
                    এই প্রজেক্টে ইতিমধ্যে <code>public/.htaccess</code> অন্তর্ভুক্ত করা আছে। InfinityFree তে পেজ রিফ্রেশ দিলে যাতে কোনো "404 Not Found" ত্রুটি না হয়, সেজন্য এটি স্বয়ংক্রিয়ভাবে রিকোয়েস্টগুলোকে <code>index.html</code> এ রিরাইট করে।
                  </p>
                </div>

                <div className="p-4 border-l-4 border-[#12432f] bg-[#faf7f0]">
                  <h4 className="font-bold text-[#12432f] text-base mb-1">
                    ধাপ ৫: ফ্রি SSL (HTTPS) সার্টিফিকেট সক্রিয়করণ
                  </h4>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    InfinityFree কন্ট্রোল প্যানেলের <strong>Free SSL Certificates</strong> সেকশনে গিয়ে <code>sgcshibir.bond</code> এর জন্য ১-ক্লিকে ফ্রি লেটস এনক্রিপ্ট (Let's Encrypt) বা ZeroSSL সার্টিফিকেট চালু করে নিন। এতে গুগলে আপনার সাইটটি সিকিউর (Secure HTTPS) হিসেবে দ্রুত র‍্যাংক করবে।
                  </p>
                </div>
              </div>
            </div>
              </div>
            </details>
          </div>
        )}

        {/* ================= TAB 8: Security & Backup ================= */}
        {activeTab === 'security' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Backup & Restore */}
            <div className="bg-white border border-[#dcd4c0] p-6 rounded-sm shadow-xs space-y-4">
              <div className="flex items-center gap-2 text-[#12432f] font-bold text-base border-b border-[#dcd4c0] pb-2">
                <Database className="w-5 h-5 text-[#c89b3c]" />
                <span>ওয়েবসাইট সম্পূর্ণ ডাটা ব্যাকআপ ও এক্সপোর্ট</span>
              </div>
              <p className="text-xs text-gray-600 leading-relaxed">
                আপনার করা সমস্ত পরিবর্তন (নোটিশ, সংবাদ, স্লাইড, সাধারণ সেটিংস) একটি একক ফাইলে ব্যাকআপ রাখতে পারেন।
              </p>

              <div className="space-y-3 pt-2">
                <button
                  onClick={() => exportSiteDataAsJson(data)}
                  className="btn btn-gold text-xs py-2 px-4 w-full flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>সম্পূর্ণ ব্যাকআপ ডাউনলোড করুন (JSON)</span>
                </button>

                <div className="pt-2">
                  <label className="btn btn-outline text-xs py-2 px-4 w-full flex items-center justify-center gap-2 cursor-pointer">
                    <Upload className="w-4 h-4" />
                    <span>ব্যাকআপ ফাইল থেকে রিস্টোর করুন</span>
                    <input
                      type="file"
                      accept=".json"
                      onChange={handleJsonUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                <button
                  onClick={handleReset}
                  className="btn text-xs py-2 px-4 w-full bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 flex items-center justify-center gap-2"
                >
                  <AlertCircle className="w-4 h-4" />
                  <span>ফ্যাক্টরি ডিফল্ট রিস্টোর (Reset Data)</span>
                </button>
              </div>
            </div>

            {/* Change Admin Password */}
            <div className="bg-white border border-[#dcd4c0] p-6 rounded-sm shadow-xs space-y-4">
              <div className="flex items-center gap-2 text-[#12432f] font-bold text-base border-b border-[#dcd4c0] pb-2">
                <Lock className="w-5 h-5 text-[#c89b3c]" />
                <span>প্রশাসন পাসওয়ার্ড পরিবর্তন</span>
              </div>
              <p className="text-xs text-gray-600 leading-relaxed">
                শিবির প্রশাসন ড্যাশবোর্ডে প্রবেশের পাসওয়ার্ড পরিবর্তন করতে নিচের তথ্য পূরণ করে সংরক্ষণ করুন।
              </p>

              {passChangeSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs rounded font-bold flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-800 flex-none" />
                  <span>✓ পাসওয়ার্ড সফলভাবে পরিবর্তিত হয়েছে! পরবর্তী লগইনে নতুন পাসওয়ার্ড কার্যকর হবে।</span>
                </div>
              )}

              {passChangeError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-none" />
                  <span>{passChangeError}</span>
                </div>
              )}

              <form onSubmit={handleChangePassword} className="space-y-3 pt-1">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    বর্তমান পাসওয়ার্ড (Current Password)
                  </label>
                  <input
                    type={showPassFields ? 'text' : 'password'}
                    required
                    value={currentPasswordInput}
                    onChange={(e) => {
                      setCurrentPasswordInput(e.target.value);
                      if (passChangeError) setPassChangeError('');
                    }}
                    placeholder="বর্তমান পাসওয়ার্ড লিখুন"
                    className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs focus:outline-none focus:border-emerald-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    নতুন পাসওয়ার্ড (New Password)
                  </label>
                  <input
                    type={showPassFields ? 'text' : 'password'}
                    required
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      if (passChangeError) setPassChangeError('');
                    }}
                    placeholder="কমপক্ষে ৪ অক্ষর"
                    className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs focus:outline-none focus:border-emerald-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    নতুন পাসওয়ার্ড নিশ্চিতকরণ (Confirm Password)
                  </label>
                  <input
                    type={showPassFields ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (passChangeError) setPassChangeError('');
                    }}
                    placeholder="নতুন পাসওয়ার্ড পুনরায় লিখুন"
                    className="w-full px-3 py-2 border border-[#dcd4c0] text-sm rounded-xs focus:outline-none focus:border-emerald-800"
                  />
                </div>

                <div className="pt-1">
                  <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={showPassFields}
                      onChange={(e) => setShowPassFields(e.target.checked)}
                      className="rounded text-emerald-800 focus:ring-emerald-800"
                    />
                    <span>পাসওয়ার্ডের অক্ষরগুলো প্রদর্শন করুন (Show Password)</span>
                  </label>
                </div>

                <button
                  type="submit"
                  className="btn btn-gold text-xs py-2.5 px-6 w-full flex items-center justify-center gap-2 mt-2"
                >
                  <Lock className="w-4 h-4" />
                  <span>নতুন পাসওয়ার্ড সংরক্ষণ করুন</span>
                </button>
              </form>
            </div>
          </div>
        )}
          </main>
        </div>
      </div>

      {/* সংবাদের ছবি ক্রপ করার পপআপ মডাল */}
      <NewsImageCropModal
        isOpen={!!cropModalSrc}
        imageSrc={cropModalSrc || ''}
        onCancel={() => setCropModalSrc(null)}
        onComplete={({ fullImageUrl, croppedImageUrl }) => {
          setNewsForm((prev) => ({
            ...prev,
            imageUrl: fullImageUrl,
            croppedImageUrl,
          }));
          setCropModalSrc(null);
        }}
      />

      {/* হিরো কভার ব্যানার (Facebook 820×312) ক্রপ করার পপআপ মডাল */}
      <HeroBannerCropModal
        isOpen={!!heroBannerCropState}
        imageSrc={heroBannerCropState?.src || ''}
        onCancel={() => setHeroBannerCropState(null)}
        onComplete={handleBannerCropComplete}
      />
    </div>
  );
};
