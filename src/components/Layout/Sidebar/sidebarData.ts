
import { SidebarItem } from '@/types/sidebar';
import {
  LayoutDashboard,
  Users,
  Megaphone,
  Target,
  Settings,
  MessageCircleQuestion,
  MessageSquare,
  Upload,
  Search,
  CreditCard,
  Archive,
  SlidersHorizontal,
  Send,
  BookOpen,
  Wrench,
  Contact,
  ListChecks,
  MessageSquareText,
  LifeBuoy
} from 'lucide-react';

export const adminSidebarItems: SidebarItem[] = [
  {
    id: 'dashboard',
    name: 'Dashboard',
    icon: LayoutDashboard,
    link: '/admin/dashboard',
    category: 'Main'
  },
  {
    id: 'group-campaigns',
    name: 'Campaigns',
    icon: Megaphone,
    link: '',
    child: [
      {
        id: 'campaigns',
        name: 'All Campaigns',
        icon: Megaphone,
        link: '/admin/campaigns',
        pathCombinations: ['/admin/campaigns/edit', '/admin/campaigns/add'],
      },
      {
        id: 'campaign-control',
        name: 'Campaign Control',
        icon: SlidersHorizontal,
        link: '/admin/campaign-control',
      },
      {
        id: 'crm-deliveries',
        name: 'CRM Deliveries',
        icon: Send,
        link: '/admin/crm-deliveries',
      },
      {
        id: 'archive',
        name: 'Archive',
        icon: Archive,
        link: '/admin/archive',
      },
    ],
  },
  {
    id: 'leads',
    name: 'Leads',
    icon: Target,
    link: '/admin/leads',
    pathCombinations: ['/admin/leads/edit', '/admin/leads/add'],
  },
  {
    id: 'group-texting',
    name: 'Texting',
    icon: MessageSquareText,
    link: '',
    child: [
      {
        id: 'homeowners',
        name: 'Homeowners',
        icon: Contact,
        link: '/admin/homeowners',
      },
      {
        id: 'lists',
        name: 'Lists',
        icon: ListChecks,
        link: '/admin/lists',
      },
      {
        id: 'upload-csv',
        name: 'Upload CSV',
        icon: Upload,
        link: '/import-csv',
      },
      {
        id: 'knowledge-base',
        name: 'Knowledge Base',
        icon: BookOpen,
        link: '/admin/knowledge-base',
      },
      {
        id: 'lf-admin',
        name: 'Admin',
        icon: Wrench,
        link: '/admin/lf-admin',
      },
    ],
  },
  {
    id: 'user-management',
    name: 'User Management',
    icon: Users,
    link: '/admin/user-management',
    pathCombinations: ['/admin/user-management', '/admin/user-management/new'],
  },
  {
    id: 'group-support',
    name: 'Support',
    icon: LifeBuoy,
    link: '',
    child: [
      {
        id: 'chats',
        name: 'Chats',
        icon: MessageSquare,
        link: '/admin/chats',
      },
      {
        id: 'faq',
        name: 'FAQs',
        icon: MessageCircleQuestion,
        link: '/admin/faq',
      },
      {
        id: 'setting-support',
        name: 'Setting & Supports',
        icon: Settings,
        link: '/admin/setting-support',
      },
    ],
  },
  {
    id: 'search',
    name: 'Search',
    icon: Search,
    link: '/search',
  },
];

export const userSidebarItems: SidebarItem[] = [
  {
    id: 'dashboard',
    name: 'Dashboard',
    icon: LayoutDashboard,
    link: '/dashboard',
    category: 'Main'
  },
  {
    id: 'campaigns',
    name: 'Campaigns',
    icon: Megaphone,
    link: '/dashboard/campaigns'
  },
  {
    id: 'leads',
    name: 'Leads',
    icon: Target,
    link: '/dashboard/leads',
    pathCombinations: [
      '/dashboard/leads/edit',
      '/dashboard/leads/add',
    ]
  },
  {
    id: 'chats',
    name: 'Chats',
    icon: MessageSquare,
    link: '/dashboard/chats',
  },
  {
    id: 'setting-support',
    name: 'Setting & Supports',
    icon: Settings,
    link: '/dashboard/setting-support',
  },
  {
    id: 'faq',
    name: 'FAQs',
    icon: MessageCircleQuestion,
    link: '/dashboard/faq',
  },
  {
    id: 'billing-control',
    name: 'Billing Control',
    icon: CreditCard,
    link: '/dashboard/billing-control',
  },
];
