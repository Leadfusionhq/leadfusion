import Image from 'next/image';
import { FC, useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AppDispatch, RootState } from '@/redux/store';
import { useSelector, useDispatch } from 'react-redux';
import { collapseSidebar } from '@/redux/theme/theme_slice';

interface SidebarItemProps {
  item: {
    id: string;
    name: string;
    icon: React.ElementType | string;
    link: string;
    category?: string;
    child?: SidebarItemProps['item'][];
  };
}

const itemIsActive = (link: string, pathname: string | null) =>
  !!link && (pathname === link || (link !== '/dashboard' && !!pathname?.startsWith(link + '/')));

// A fold-open section (Campaigns, Texting, Support). Opens by itself when you
// are on one of its pages; otherwise remembers whether you left it open.
const SidebarGroup: FC<SidebarItemProps> = ({ item }) => {
  const pathname = usePathname();
  const { collapsed } = useSelector((state: RootState) => state.theme);
  const children = item.child || [];
  const hasActive = children.some((c) => itemIsActive(c.link, pathname));
  const storeKey = `lf_sidebar_open_${item.id}`;
  const [open, setOpen] = useState<boolean>(hasActive);

  useEffect(() => {
    if (hasActive) { setOpen(true); return; }
    try { if (localStorage.getItem(storeKey) === '1') setOpen(true); } catch { /* ignore */ }
  }, [hasActive, storeKey]);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    try { localStorage.setItem(storeKey, next ? '1' : '0'); } catch { /* ignore */ }
  };

  const Icon = item.icon;

  return (
    <div className="my-1">
      {/* Section header (hidden in the narrow icon-only sidebar, where the pages show as icons) */}
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className={`w-full group relative flex items-center gap-3 px-4 py-3.5 min-h-[44px] rounded-xl cursor-pointer transition-all duration-200
        ${hasActive ? 'text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'}
        ${collapsed ? 'lg:hidden' : ''}`}
      >
        <div className="relative z-10 flex items-center justify-center">
          {typeof Icon === 'string' ? (
            <Image unoptimized src={Icon} alt={item.name} width={20} height={20} className="object-contain" />
          ) : (
            <Icon size={20} strokeWidth={hasActive ? 2.5 : 2} />
          )}
        </div>
        <span className="flex-1 text-left whitespace-nowrap text-sm font-medium tracking-wide">{item.name}</span>
        <ChevronDown size={16} className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>

      <div className={`${open ? 'block' : 'hidden'} ${collapsed ? 'lg:block lg:pl-0 lg:border-l-0' : ''} pl-4 ml-3 border-l border-white/10`}>
        {children.map((c) => (
          <SidebarItem key={c.id} item={c} />
        ))}
      </div>
    </div>
  );
};

const SidebarItem: FC<SidebarItemProps> = ({ item }) => {
  if (item.child && item.child.length) return <SidebarGroup item={item} />;
  return <SidebarLink item={item} />;
};

const SidebarLink: FC<SidebarItemProps> = ({ item }) => {
  const pathname = usePathname();
  const dispatch = useDispatch();
  const { collapsed } = useSelector((state: RootState) => state.theme);

  const isActive = itemIsActive(item.link, pathname);

  const Icon = item.icon;

  const handleClick = () => {
    if (window.innerWidth < 1024) {
      dispatch(collapseSidebar(false));
    }
  };

  return (
    <Link href={item.link} className="block group" onClick={handleClick}>
      <div
        className={`relative flex items-center gap-3 overflow-hidden 
        ${collapsed ? "justify-start px-4 lg:justify-center lg:px-2" : "px-4"} 
        py-3.5 min-h-[44px] my-1 rounded-xl cursor-pointer transition-all duration-200 ease-[cubic-bezier(0.25,0.1,0.25,1)]
        ${isActive
            ? 'bg-gradient-to-r from-[#204969] to-[#306A64] text-white shadow-md shadow-[#204969]/20'
            : 'text-gray-400 hover:text-white hover:bg-white/5 active:bg-white/10'}
        `}
      >
        {/* Premium Active Glow (Left Strip) */}
        {!collapsed && isActive && (
          <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-[#4facfe] to-[#00f2fe] shadow-[0_0_15px_#00f2fe] rounded-r-full animate-pulse" />
        )}

        <div className={`relative z-10 flex items-center justify-center transition-transform duration-300 ${!isActive && 'group-hover:scale-110'}`}>
          {typeof Icon === 'string' ? (
            <Image
              priority
              unoptimized
              src={Icon}
              alt={item.name}
              width={20}
              height={20}
              className="object-contain"
            />
          ) : (
            <Icon size={20} strokeWidth={isActive ? 2.5 : 2} />
          )}
        </div>

        <div className={`whitespace-nowrap overflow-hidden text-ellipsis text-sm font-medium tracking-wide relative z-10 transition-transform duration-300 group-hover:translate-x-1 ${collapsed ? 'lg:hidden' : ''}`}>
          {item.name}
        </div>

        {/* Tooltip for Collapsed State */}
        {collapsed && (
          <div className="absolute left-full top-1/2 -translate-y-1/2 ml-3 px-3 py-1.5 bg-gray-900 text-white text-xs font-semibold rounded-md shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50 whitespace-nowrap border border-gray-700">
            {item.name}
            {/* Arrow */}
            <div className="absolute top-1/2 -translate-y-1/2 -left-1 w-2 h-2 bg-gray-900 border-l border-b border-gray-700 rotate-45"></div>
          </div>
        )}

      </div>
    </Link>
  );
};

export default SidebarItem;
