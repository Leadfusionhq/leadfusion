"use client";

import { useCallback, useEffect, useState, useMemo } from "react";
import { CAMPAIGNS_API, API_URL, LOCATION_API } from "@/utils/apiUrl";
import axiosWrapper from "@/utils/api";
import { useSelector } from "react-redux";
import { RootState } from "@/redux/store";
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  useReactTable,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  ColumnDef,
  flexRender,
  SortingState,
  ColumnFiltersState,
} from "@tanstack/react-table";
import {
  Search,
  Filter,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Trash2,
  Edit2,
  Eye,
  Plus,
  Megaphone,
  PlayCircle,
  PauseCircle,
  AlertCircle,
  UserPlus,
  Users,
  MapPin,
  ListFilter,
  Mail,
  Phone
} from "lucide-react";
import { toast } from 'react-toastify';
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { Menu, MenuItem, IconButton, Popover, Tooltip } from "@mui/material"; // Keeping MUI for complex menus/popovers if preferred, or could switch to pure custom
import { STATUS, LEAD_TYPE, leadTypeLabel } from "@/constants/enums";
import useDebounce from '@/hooks/useDebounce';

// --- Types ---

type User = {
  _id: string;
  name: string;
  email: string;
};

type StateOption = {
  abbreviation: string;
  name: string;
};

type Campaign = {
  _id: string;
  campaign_id: string;
  name: string;
  status: string;
  lead_type: string;
  exclusivity: string;
  language: string;
  geography: {
    state: {
      abbreviation: string;
      _id: string;
      name: string;
    } | string | { name: string; abbreviation: string }[];
    coverage: {
      type: string;
      partial?: {
        zip_codes?: string[];
        zipcode?: string;
      };
    };
  };
  delivery: {
    method: string | string[];
    email?: {
      addresses: string;
    };
    phone?: {
      numbers: string;
    };
  };
  user_id?: {
    email: string;
    name: string;
    _id: string;
  };
  note?: string;
  boberdoo_filter_set_id?: string;
  createdAt: string;
  updatedAt: string;
};

type ApiResponse = {
  data: Campaign[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  message?: string;
};

type UsersApiResponse = {
  data: User[];
  message?: string;
};

// --- Components ---

const StatusBadge = ({ status }: { status: string }) => {
  const statusColors: { [key: string]: string } = {
    'ACTIVE': 'bg-emerald-50 text-emerald-700 border-emerald-200',
    'PAUSED': 'bg-amber-50 text-amber-700 border-amber-200',
    'DRAFT': 'bg-gray-50 text-gray-700 border-gray-200',
    'ARCHIVED': 'bg-red-50 text-red-700 border-red-200',
    'COMPLETED': 'bg-blue-50 text-blue-700 border-blue-200',
  };

  const colorClass = statusColors[status] || 'bg-gray-50 text-gray-700 border-gray-200';
  const dotColor = status === 'ACTIVE' ? 'bg-emerald-600' :
    status === 'PAUSED' ? 'bg-amber-600' :
      status === 'ARCHIVED' ? 'bg-red-600' :
        status === 'COMPLETED' ? 'bg-blue-600' : 'bg-gray-500';

  const formatStatus = (s: string) => s.replace(/_/g, ' ').toLowerCase().replace(/^\w/, c => c.toUpperCase());

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${colorClass}`}>
      <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${dotColor}`}></span>
      {formatStatus(status)}
    </span>
  );
};

const StatCard = ({ title, value, icon: Icon, color, subtext }: { title: string, value: string | number, icon: any, color: string, subtext?: string }) => {
  const isBlack = color.includes('bg-black');

  return (
    <div className={`p-3 sm:p-4 md:p-6 rounded-xl sm:rounded-2xl shadow-sm border flex items-center gap-3 sm:gap-4 transition-all duration-200 hover:scale-[1.01] hover:shadow-md ${isBlack ? "bg-black border-black text-white" : "bg-white border-gray-100"}`}>
      <div className={`p-2 sm:p-3 rounded-lg sm:rounded-xl ${isBlack ? "bg-gray-800 text-white" : color}`}>
        <Icon className={`w-5 h-5 sm:w-6 sm:h-6`} />
      </div>
      <div className="min-w-0 flex-1">
        <p className={`text-xs sm:text-sm font-medium ${isBlack ? "text-gray-400" : "text-gray-500"} truncate`}>{title}</p>
        <h3 className={`text-lg sm:text-xl md:text-2xl font-bold mt-0.5 ${isBlack ? "text-white" : "text-gray-900"}`}>{value}</h3>
        {subtext && <p className={`text-[10px] sm:text-xs mt-0.5 sm:mt-1 ${isBlack ? "text-gray-500" : "text-gray-400"} truncate`}>{subtext}</p>}
      </div>
    </div>
  );
};

// Mobile Campaign Card Component
const MobileCampaignCard = ({ campaign, onDelete }: { campaign: Campaign; onDelete: () => void }) => {
  const router = useRouter();

  const getStateDisplay = () => {
    const state = campaign.geography?.state;
    if (!state) return "--";
    if (Array.isArray(state)) {
      return state.length > 1 ? `${state[0].abbreviation || state[0].name}+${state.length - 1}` : (state[0]?.abbreviation || state[0]?.name || "--");
    }
    if (typeof state === 'string') return state;
    return state.abbreviation || state.name || "--";
  };

  const getCoverage = () => {
    const coverage = campaign.geography?.coverage;
    if (!coverage) return "--";
    if (coverage.type === 'nationwide') return 'Nationwide';
    if (coverage.type === 'statewide') return 'Statewide';
    if (coverage.type === 'partial' && coverage.partial?.zip_codes) {
      return `${coverage.partial.zip_codes.length} zips`;
    }
    return coverage.type || "--";
  };

  return (
    <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
      {/* Header */}
      <div className="flex items-start justify-between mb-2">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-gray-900 truncate">{campaign.name}</p>
          <p className="text-xs text-gray-500 font-mono mt-0.5">#{campaign.campaign_id}</p>
        </div>
        <StatusBadge status={campaign.status} />
      </div>

      {/* Client */}
      {campaign.user_id && (
        <p className="text-xs text-gray-600 mb-3 truncate">
          <span className="text-gray-400">Client:</span> {campaign.user_id.name || campaign.user_id.email}
        </p>
      )}

      {/* Info Grid */}
      <div className="grid grid-cols-3 gap-2 text-[10px] text-gray-500 mb-3">
        <div>
          <p className="text-gray-400">Type</p>
          <p className="font-medium text-gray-700">{leadTypeLabel(campaign.lead_type) || "--"}</p>
        </div>
        <div>
          <p className="text-gray-400">State</p>
          <p className="font-medium text-gray-700">{getStateDisplay()}</p>
        </div>
        <div>
          <p className="text-gray-400">Coverage</p>
          <p className="font-medium text-gray-700 capitalize">{getCoverage()}</p>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex gap-2 py-3 border-t border-gray-100">
        <button
          onClick={() => router.push(`/admin/campaigns/${campaign._id}`)}
          className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-gray-700 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors min-h-[36px]"
        >
          <Eye size={14} />
          View
        </button>
        <button
          onClick={() => router.push(`/admin/campaigns/${campaign._id}/edit`)}
          className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-gray-700 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors min-h-[36px]"
        >
          <Edit2 size={14} />
          Edit
        </button>
        <button
          onClick={() => router.push(`/admin/campaigns/${campaign._id}/leads/add`)}
          className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors min-h-[36px]"
        >
          <UserPlus size={14} />
          Lead
        </button>
        <button
          onClick={onDelete}
          className="flex items-center justify-center px-3 py-2 text-xs font-medium text-red-600 bg-red-50 rounded-lg hover:bg-red-100 transition-colors min-h-[36px]"
        >
          <Trash2 size={14} />
        </button>
      </div>

      {/* Date */}
      <div className="flex items-center justify-between text-xs text-gray-400">
        <span>Created: {new Date(campaign.createdAt).toLocaleDateString()}</span>
      </div>
    </div>
  );
};

export default function CampaignTable() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Pagination
  const [pagination, setPagination] = useState({
    pageIndex: 0,
    pageSize: 10,
  });
  const [totalRows, setTotalRows] = useState<number>(0);

  // Filters state
  const [users, setUsers] = useState<User[]>([]);
  const [states, setStates] = useState<StateOption[]>([]);

  // Active Filters
  const [selectedUser, setSelectedUser] = useState<string>("");
  const [selectedState, setSelectedState] = useState<string>("");
  const [selectedStatus, setSelectedStatus] = useState<string>("");
  const [selectedLeadType, setSelectedLeadType] = useState<string>("");

  // TanStack Table State
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState("");
  const debouncedGlobalFilter = useDebounce(globalFilter, 300);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);

  // Filter Popover State
  const [filterAnchorEl, setFilterAnchorEl] = useState<HTMLButtonElement | null>(null);
  const [tempFilters, setTempFilters] = useState({
    user: "",
    state: "",
    status: "",
    leadType: ""
  });

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [campaignToDelete, setCampaignToDelete] = useState<Campaign | null>(null);

  const token = useSelector((state: RootState) => state.auth.token);
  const router = useRouter();


  // --- Helper Data Fetching ---
  const fetchUsers = useCallback(async () => {
    try {
      const response = (await axiosWrapper("get", API_URL.GET_ALL_USERS, {}, token ?? undefined)) as UsersApiResponse;
      setUsers(response.data || []);
    } catch (err) { console.error(err); }
  }, [token]);

  const fetchStates = useCallback(async () => {
    try {
      const response = await axiosWrapper("get", LOCATION_API.GET_STATES, {}, token ?? undefined) as { data: StateOption[] };
      setStates(response.data || []);
    } catch (err) { console.error(err); }
  }, [token]);

  // --- Campaign Fetching ---
  const fetchCampaigns = useCallback(async (pageIndex: number, pageSize: number, search?: string) => {
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams({
        page: (pageIndex + 1).toString(),
        limit: pageSize.toString(),
        ...(selectedUser && { user_id: selectedUser }),
        ...(selectedState && { state: selectedState }),
        ...(selectedStatus && { status: selectedStatus }),
        ...(selectedLeadType && { lead_type: selectedLeadType }),
      });

      if (search) params.append('search', search);

      const response = (await axiosWrapper(
        "get",
        `${CAMPAIGNS_API.GET_ALL_CAMPAIGNS}?${params.toString()}`,
        {},
        token ?? undefined
      )) as ApiResponse;

      setCampaigns(response.data || []);
      setTotalRows(response.meta?.total || 0);
    } catch (err) {
      console.error("Failed to fetch campaigns:", err);
      setError("Failed to fetch campaigns");
    } finally {
      setLoading(false);
    }
  }, [token, selectedUser, selectedState, selectedStatus, selectedLeadType]);

  // Initial Data Load
  useEffect(() => {
    if (token) {
      fetchUsers();
      fetchStates();
    }
  }, [token, fetchUsers, fetchStates]);

  // Fetch data on changes
  useEffect(() => {
    if (token) {
      fetchCampaigns(pagination.pageIndex, pagination.pageSize, debouncedGlobalFilter);
    }
  }, [token, pagination.pageIndex, pagination.pageSize, debouncedGlobalFilter, selectedUser, selectedState, selectedStatus, selectedLeadType, fetchCampaigns]);

  // Reset pagination when filters change
  useEffect(() => {
    setPagination(prev => ({ ...prev, pageIndex: 0 }));
  }, [debouncedGlobalFilter, selectedUser, selectedState, selectedStatus, selectedLeadType]);

  // --- Actions ---
  const handleDelete = (row: Campaign) => {
    setCampaignToDelete(row);
    setConfirmOpen(true);
  };

  const confirmDelete = async () => {
    if (!campaignToDelete) return;
    try {
      const response = await axiosWrapper(
        "delete",
        CAMPAIGNS_API.DELETE_CAMPAIGN.replace(':campaignId', campaignToDelete._id),
        {},
        token ?? undefined
      ) as { result?: { deleted: boolean; message: string; }; message: string };

      if (response.result?.deleted || response.message?.includes('success')) {
        toast.success(response.message || 'Campaign deleted successfully');
        setConfirmOpen(false);
        setCampaignToDelete(null);
        fetchCampaigns(pagination.pageIndex, pagination.pageSize, debouncedGlobalFilter);
        setTotalRows(prev => prev - 1);
      } else {
        toast.error('Failed to delete campaign');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete campaign');
    }
  };


  // --- Filter Logic ---
  const handleFilterClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    setTempFilters({
      user: selectedUser,
      state: selectedState,
      status: selectedStatus,
      leadType: selectedLeadType
    });
    setFilterAnchorEl(event.currentTarget);
  };

  const handleFilterClose = () => {
    setFilterAnchorEl(null);
  };

  const handleApplyFilters = () => {
    setSelectedUser(tempFilters.user);
    setSelectedState(tempFilters.state);
    setSelectedStatus(tempFilters.status);
    setSelectedLeadType(tempFilters.leadType);
    handleFilterClose();
  };

  const handleClearFilters = () => {
    setSelectedUser("");
    setSelectedState("");
    setSelectedStatus("");
    setSelectedLeadType("");
  };


  // --- Table Columns ---
  const columns: ColumnDef<Campaign>[] = useMemo(() => [
    {
      accessorKey: "name",
      header: "Campaign Info",
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="text-sm font-semibold text-gray-900">{row.original.name}</span>
          <span className="text-xs text-gray-500 font-mono mt-0.5">ID: {row.original.campaign_id}</span>
        </div>
      )
    },
    {
      accessorKey: "user_id",
      header: "Client",
      cell: ({ row }) => row.original.user_id ? (
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center text-xs font-medium text-gray-600">
            {row.original.user_id.name.charAt(0).toUpperCase()}
          </div>
          <span className="text-sm text-gray-700">{row.original.user_id.name}</span>
        </div>
      ) : <span className="text-gray-400 italic text-sm">--</span>
    },
    {
      accessorKey: "geography",
      header: "Coverage",
      cell: ({ row }) => {
        const geography = row.original.geography;
        const stateData = geography?.state;
        const partialData = geography?.coverage?.partial;

        let displayState = "N/A";
        let isZipCodes = false;
        let zipCodes: string[] = [];

        if (Array.isArray(stateData) && stateData.length > 0) {
          displayState = stateData.map((s: any) => s.name || s).join(", ");
        } else if (typeof stateData === 'string' && stateData.trim() !== '') {
          displayState = stateData;
        } else if (stateData && typeof stateData === 'object' && 'name' in stateData) {
          displayState = (stateData as any).name;
        } else {
          // Fallback to Zip Codes if state is missing
          if (partialData?.zip_codes && Array.isArray(partialData.zip_codes) && partialData.zip_codes.length > 0) {
            isZipCodes = true;
            zipCodes = partialData.zip_codes;
            displayState = `${zipCodes.length} Zip ${zipCodes.length === 1 ? 'Code' : 'Codes'}`;
          } else if (partialData?.zipcode) {
            isZipCodes = true;
            zipCodes = [partialData.zipcode];
            displayState = partialData.zipcode;
          }
        }

        if (isZipCodes) {
          return (
            <Tooltip title={zipCodes.join(", ")} arrow placement="top">
              <span className="text-sm text-blue-700 font-medium bg-blue-50 px-2 py-1 rounded-md whitespace-nowrap cursor-help border border-blue-100">
                {displayState}
              </span>
            </Tooltip>
          );
        }

        return (
          <div className="flex items-center gap-1.5 line-clamp-1 max-w-[150px]" title={displayState}>
            <MapPin size={14} className="text-gray-400 shrink-0" />
            <span className="text-sm text-gray-700 font-medium truncate">{displayState || "All"}</span>
          </div>
        )
      }
    },
    {
      accessorKey: "lead_type",
      header: "Lead Type",
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          <Users size={14} className="text-gray-400" />
          <span className="text-sm text-gray-700">{leadTypeLabel(row.original.lead_type)}</span>
        </div>
      )
    },
    {
      accessorKey: "delivery.method",
      header: "Delivery",
      cell: ({ row }) => {
        const delivery = row.original.delivery;
        const methods = Array.isArray(delivery?.method)
          ? delivery.method
          : typeof delivery?.method === 'string'
            ? [delivery.method]
            : [];

        const hasEmail = methods.some(m => m.toLowerCase().includes('email'));
        const hasPhone = methods.some(m => m.toLowerCase().includes('phone') || m.toLowerCase().includes('call'));

        return (
          <div className="flex items-center gap-2">
            {hasEmail && (
              <Tooltip title={delivery?.email?.addresses || "No email provided"} arrow placement="top">
                <div className="h-7 w-7 rounded-md bg-blue-50 text-blue-600 flex items-center justify-center cursor-help border border-blue-100">
                  <Mail size={13} />
                </div>
              </Tooltip>
            )}
            {hasPhone && (
              <Tooltip title={delivery?.phone?.numbers || "No phone provided"} arrow placement="top">
                <div className="h-7 w-7 rounded-md bg-purple-50 text-purple-600 flex items-center justify-center cursor-help border border-purple-100">
                  <Phone size={13} />
                </div>
              </Tooltip>
            )}
            {!hasEmail && !hasPhone && (
              <span className="text-xs text-gray-400 italic">--</span>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "boberdoo_filter_set_id",
      header: "Filter Set ID",
      cell: ({ row }) => (
        <span className="text-sm text-gray-600 font-mono">{row.original.boberdoo_filter_set_id || "-"}</span>
      )
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <StatusBadge status={row.original.status} />
    },
    {
      id: "actions",
      header: "",
      cell: ({ row }) => {
        const campaign = row.original;
        return (
          <ActionMenu
            campaign={campaign}
            onDelete={() => handleDelete(campaign)}
          />
        )
      }
    }
  ], []);

  const table = useReactTable({
    data: campaigns,
    columns,
    pageCount: Math.ceil(totalRows / pagination.pageSize),
    state: {
      pagination,
      sorting,
      columnFilters,
      globalFilter,
    },
    onPaginationChange: setPagination,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    manualPagination: true,
    manualFiltering: true,
    manualSorting: true,
  });

  // Calculate stats for cards
  const activeCount = campaigns.filter(c => c.status === 'ACTIVE').length; // Note: This is page-level only if we rely on fetched data. Ideal is server stats.
  // For "10/10" feel we should probably display total active from metadata if available, OR just use totalRows for now. 
  // Let's use `totalRows` for total, and just visually show Active/Paused based on current view or generic placeholder if no server API for stats.
  // Assuming totalRows is total campaigns.

  return (
    <div className="space-y-4 sm:space-y-6 animate-in fade-in duration-500">

      {/* --- Stats Section --- */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
        <StatCard
          title="Total"
          value={totalRows}
          icon={Megaphone}
          color="text-white bg-black"
        />
        <StatCard
          title="Active"
          value={activeCount > 0 ? activeCount : "--"}
          subtext="Current page"
          icon={PlayCircle}
          color="text-emerald-600 bg-emerald-100"
        />
        <div className="hidden md:block">
          <StatCard
            title="Types"
            value={new Set(campaigns.map(c => c.lead_type)).size}
            subtext="Variety"
            icon={ListFilter}
            color="text-blue-600 bg-blue-100"
          />
        </div>
      </div>

      {/* --- Header & Filters --- */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4 bg-white p-4 sm:p-6 rounded-xl sm:rounded-2xl shadow-sm border border-gray-100">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-2xl font-bold text-gray-900 tracking-tight">Campaigns</h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5 sm:mt-1 hidden sm:block">Manage campaigns, track performance</p>
        </div>

        <div className="flex flex-row gap-2 w-full sm:w-auto">
          {/* Search */}
          <div className="relative group flex-1 sm:flex-none">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 group-hover:text-black transition-colors" />
            <input
              type="text"
              placeholder="Search..."
              value={globalFilter ?? ""}
              onChange={(e) => setGlobalFilter(e.target.value)}
              className="w-full sm:w-48 md:w-64 pl-10 pr-4 py-2.5 min-h-[44px] bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black/5 focus:border-black/20 transition-all"
            />
          </div>

          {/* Filter Button */}
          <button
            onClick={handleFilterClick}
            className={`flex items-center gap-2 px-4 py-2.5 min-h-[44px] border rounded-xl transition-all ${Boolean(filterAnchorEl) || (selectedUser || selectedState || selectedStatus || selectedLeadType)
              ? "bg-black text-white border-black shadow-md"
              : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50 active:bg-gray-100"
              }`}
          >
            <Filter size={16} />
            <span className="text-sm font-medium hidden sm:inline">Filters</span>
            {(selectedUser || selectedState || selectedStatus || selectedLeadType) && (
              <span className="flex h-2 w-2 rounded-full bg-red-500"></span>
            )}
          </button>
        </div>
      </div>

      {/* --- Mobile Card View --- */}
      <div className="md:hidden space-y-3">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="bg-white rounded-xl p-4 border border-gray-100 animate-pulse">
              <div className="flex justify-between mb-2">
                <div className="h-5 w-32 bg-gray-100 rounded"></div>
                <div className="h-5 w-16 bg-gray-100 rounded-full"></div>
              </div>
              <div className="h-3 w-24 bg-gray-100 rounded mb-3"></div>
              <div className="grid grid-cols-3 gap-2 mb-3">
                <div className="h-8 bg-gray-100 rounded"></div>
                <div className="h-8 bg-gray-100 rounded"></div>
                <div className="h-8 bg-gray-100 rounded"></div>
              </div>
            </div>
          ))
        ) : campaigns.length ? (
          campaigns.map(campaign => (
            <MobileCampaignCard key={campaign._id} campaign={campaign} onDelete={() => handleDelete(campaign)} />
          ))
        ) : (
          <div className="bg-white rounded-xl p-8 border border-gray-100 text-center">
            <Megaphone className="h-10 w-10 text-gray-200 mx-auto mb-3" />
            <p className="text-gray-900 font-medium">No campaigns found</p>
            <p className="text-sm text-gray-500">Try adjusting filters</p>
          </div>
        )}
      </div>

      {/* --- Desktop Table --- */}
      <div className="hidden md:block bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/50">
                {table.getHeaderGroups().map(headerGroup => (
                  headerGroup.headers.map(header => (
                    <th key={header.id} className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                      {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                    </th>
                  ))
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="px-6 py-4"><div className="h-6 w-32 bg-gray-100 rounded" /></td>
                    <td className="px-6 py-4"><div className="h-6 w-24 bg-gray-100 rounded" /></td>
                    <td className="px-6 py-4"><div className="h-6 w-20 bg-gray-100 rounded" /></td>
                    <td className="px-6 py-4"><div className="h-6 w-20 bg-gray-100 rounded" /></td>
                    <td className="px-6 py-4"><div className="h-6 w-16 bg-gray-100 rounded-full" /></td>
                    <td className="px-6 py-4"><div className="h-8 w-8 bg-gray-100 rounded ml-auto" /></td>
                  </tr>
                ))
              ) : table.getRowModel().rows.length ? (
                table.getRowModel().rows.map(row => (
                  <tr key={row.id} className="group hover:bg-gray-50/80 transition-colors">
                    {row.getVisibleCells().map(cell => (
                      <td key={cell.id} className="px-6 py-4 whitespace-nowrap">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={columns.length} className="px-6 py-24 text-center text-gray-500">
                    <div className="flex flex-col items-center justify-center">
                      <Megaphone className="h-12 w-12 text-gray-200 mb-4" />
                      <p className="text-lg font-medium text-gray-900">No campaigns found</p>
                      <p className="text-sm">Try creating one or adjusting filters.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination - Responsive */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 sm:px-6 py-4 bg-white rounded-xl border border-gray-100">
        <div className="text-xs sm:text-sm text-gray-500 order-2 sm:order-1">
          <span className="hidden sm:inline">Showing </span>
          <span className="font-medium text-gray-900">{(pagination.pageIndex * pagination.pageSize) + 1}</span>
          <span> - </span>
          <span className="font-medium text-gray-900">{Math.min((pagination.pageIndex + 1) * pagination.pageSize, totalRows)}</span>
          <span> of </span>
          <span className="font-medium text-gray-900">{totalRows}</span>
        </div>
        <div className="flex items-center gap-2 order-1 sm:order-2">
          <select
            value={pagination.pageSize}
            onChange={e => table.setPageSize(Number(e.target.value))}
            className="hidden sm:block pl-3 pr-8 py-1.5 text-sm border-gray-300 focus:outline-none focus:ring-black focus:border-black rounded-lg border"
          >
            {[10, 20, 30, 50].map(pageSize => (
              <option key={pageSize} value={pageSize}>Show {pageSize}</option>
            ))}
          </select>
          <div className="flex rounded-lg shadow-sm">
            <button
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
              className="inline-flex items-center justify-center w-10 h-10 sm:w-auto sm:h-auto sm:px-3 sm:py-1.5 rounded-l-lg border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 active:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
              className="inline-flex items-center justify-center w-10 h-10 sm:w-auto sm:h-auto sm:px-3 sm:py-1.5 rounded-r-lg border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 active:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </div>

      {/* Filter Popover */}
      <Popover
        open={Boolean(filterAnchorEl)}
        anchorEl={filterAnchorEl}
        onClose={handleFilterClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        PaperProps={{
          sx: { p: 0, width: 320, borderRadius: '16px', boxShadow: '0 4px 20px rgba(0,0,0,0.08)' }
        }}
      >
        <div className="p-4 border-b border-gray-100">
          <h3 className="font-semibold text-gray-900">Filter Campaigns</h3>
        </div>
        <div className="p-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1.5 uppercase tracking-wide">Client</label>
            <select
              value={tempFilters.user}
              onChange={(e) => setTempFilters(prev => ({ ...prev, user: e.target.value }))}
              className="w-full rounded-lg border-gray-200 text-sm focus:border-black focus:ring-black"
            >
              <option value="">All Clients</option>
              {users.map(u => <option key={u._id} value={u._id}>{u.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1.5 uppercase tracking-wide">State</label>
            <select
              value={tempFilters.state}
              onChange={(e) => setTempFilters(prev => ({ ...prev, state: e.target.value }))}
              className="w-full rounded-lg border-gray-200 text-sm focus:border-black focus:ring-black"
            >
              <option value="">All States</option>
              {states.map(s => <option key={s.abbreviation} value={s.abbreviation}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1.5 uppercase tracking-wide">Status</label>
            <div className="flex flex-wrap gap-2">
              {['ACTIVE', 'PAUSED', 'DRAFT', 'ARCHIVED'].map(status => (
                <button
                  key={status}
                  onClick={() => setTempFilters(prev => ({ ...prev, status: prev.status === status ? "" : status }))}
                  className={`px-3 py-1.5 text-xs font-medium rounded-full border transition-all ${tempFilters.status === status
                    ? "bg-black text-white border-black"
                    : "bg-white text-gray-600 border-gray-200 hover:border-gray-300"
                    }`}
                >
                  {status.charAt(0) + status.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1.5 uppercase tracking-wide">Lead Type</label>
            <select
              value={tempFilters.leadType}
              onChange={(e) => setTempFilters(prev => ({ ...prev, leadType: e.target.value }))}
              className="w-full rounded-lg border-gray-200 text-sm focus:border-black focus:ring-black"
            >
              <option value="">All Types</option>
              {Object.values(LEAD_TYPE).map(t => <option key={t} value={t}>{leadTypeLabel(t)}</option>)}
            </select>
          </div>
        </div>
        <div className="p-4 bg-gray-50 border-t border-gray-100 flex gap-2">
          <button
            onClick={handleClearFilters}
            className="flex-1 px-4 py-2 bg-white border border-gray-200 text-gray-700 text-sm font-medium rounded-xl hover:bg-gray-50"
          >
            Clear
          </button>
          <button
            onClick={handleApplyFilters}
            className="flex-1 px-4 py-2 bg-black text-white text-sm font-medium rounded-xl hover:bg-gray-800 shadow-lg shadow-black/10"
          >
            Apply Filters
          </button>
        </div>
      </Popover>

      <ConfirmDialog
        open={confirmOpen}
        title="Delete Campaign"
        message={`Are you sure you want to delete campaign "${campaignToDelete?.name}"?`}
        onConfirm={confirmDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}

// Sub-component for Menu
const ActionMenu = ({ campaign, onDelete }: { campaign: Campaign, onDelete: () => void }) => {
  const router = useRouter();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    setAnchorEl(event.currentTarget);
  };
  const handleClose = () => {
    setAnchorEl(null);
  };

  return (
    <>
      <div className="text-right">
        <IconButton onClick={handleClick} size="small" className="text-gray-400 hover:text-gray-600 hover:bg-gray-50">
          <MoreHorizontal className="h-5 w-5" />
        </IconButton>
      </div>
      <Menu
        anchorEl={anchorEl}
        open={open}
        onClose={handleClose}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
        PaperProps={{
          elevation: 0,
          sx: {
            overflow: 'visible',
            filter: 'drop-shadow(0px 2px 8px rgba(0,0,0,0.08))',
            mt: 1.5,
            '& .MuiAvatar-root': { width: 32, height: 32, ml: -0.5, mr: 1 },
            borderRadius: '12px',
            border: '1px solid #f3f4f6'
          },
        }}
      >
        <MenuItem onClick={() => { router.push(`/admin/campaigns/${campaign._id}`); handleClose(); }} disableRipple className="text-sm font-medium text-gray-700 gap-2">
          <Eye size={16} /> View Details
        </MenuItem>
        <MenuItem onClick={() => { router.push(`/admin/campaigns/${campaign._id}/edit`); handleClose(); }} disableRipple className="text-sm font-medium text-gray-700 gap-2">
          <Edit2 size={16} /> Edit Campaign
        </MenuItem>
        <MenuItem onClick={() => { router.push(`/admin/campaigns/${campaign._id}/leads/add`); handleClose(); }} disableRipple className="text-sm font-medium text-gray-700 gap-2">
          <UserPlus size={16} /> Add Lead
        </MenuItem>
        <MenuItem onClick={() => { router.push(`/admin/leads?campaign_id=${campaign._id}`); handleClose(); }} disableRipple className="text-sm font-medium text-gray-700 gap-2">
          <ListFilter size={16} /> View Leads
        </MenuItem>
        <MenuItem onClick={() => { onDelete(); handleClose(); }} disableRipple className="text-sm font-medium text-red-600 gap-2">
          <Trash2 size={16} /> Delete
        </MenuItem>
      </Menu>
    </>
  )
}