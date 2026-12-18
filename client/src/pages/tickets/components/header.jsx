import { Plus, Search, Filter, X, ChevronDown, FileSpreadsheet, Loader2, Calendar } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useState, useEffect, useCallback } from "react";
import { NavLink, useSearchParams } from "react-router-dom";
import useTickets from "../../../lib/hooks/useTickets";
import useAuth from "../../../lib/hooks/useAuth";
import { useToast } from "../../../components/ui/toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "../../../components/ui/dialog";
import { exportTicketsToExcel } from "../../../lib/utils/ticketExportUtils";
import { useDebounce } from "../../../lib/hooks/ticketHooks";

export default function Header() {
    const { tickets, setFilters, filters, statusCount, setCurrentPage } = useTickets();
    const { user } = useAuth();
    const { addToast } = useToast();
    const [isExporting, setIsExporting] = useState(false);
    const [isExportModalOpen, setIsExportModalOpen] = useState(false);
    const todayDateStr = new Date().toLocaleDateString('en-CA');
    const [exportMode, setExportMode] = useState('single'); // 'single' | 'range'
    const [exportDate, setExportDate] = useState(todayDateStr);
    const [exportStartDate, setExportStartDate] = useState(todayDateStr);
    const [exportEndDate, setExportEndDate] = useState(todayDateStr);
    const [exportStatus, setExportStatus] = useState('');
    const [exportValidationError, setExportValidationError] = useState('');
    const [searchParams, setSearchParams] = useSearchParams();
    const isMacsoftRole = user && ['MACSOFT_ADMIN', 'MACSOFT_HEAD', 'MACSOFT_SUPPORT'].includes(user.role);

    const handleOpenExportModal = () => {
        setExportValidationError('');
        setIsExportModalOpen(true);
    };

    const handleExport = async () => {
        if (isExporting) return;
        setExportValidationError('');

        if (exportMode === 'single') {
            if (!exportDate) {
                setExportValidationError('Please select a date to export.');
                return;
            }
        } else {
            if (!exportStartDate || !exportEndDate) {
                setExportValidationError('Please select both start date and end date.');
                return;
            }
            if (exportStartDate > exportEndDate) {
                setExportValidationError('Start date cannot be after end date.');
                return;
            }
        }

        try {
            setIsExporting(true);
            const exportParams = exportMode === 'single'
                ? { date: exportDate, status: exportStatus || undefined, user }
                : { startDate: exportStartDate, endDate: exportEndDate, status: exportStatus || undefined, user };

            const result = await exportTicketsToExcel(exportParams);
            setIsExportModalOpen(false);
            if (addToast) {
                addToast({
                    title: "Excel Export Completed",
                    description: `Successfully exported ${result.count} ticket(s) to ${result.filename}`,
                    variant: "success",
                    duration: 4000
                });
            }
        } catch (error) {
            console.error("Failed to export tickets:", error);
            if (addToast) {
                addToast({
                    title: "Export Failed",
                    description: error?.response?.data?.message || error?.message || "Failed to generate Excel report. Please try again.",
                    variant: "destructive",
                    duration: 5000
                });
            }
        } finally {
            setIsExporting(false);
        }
    };
    const [activeFilter, setActiveFilter] = useState(filters?.status || '');
    const [activeStageFilter, setActiveStageFilter] = useState(filters?.stage || '');
    const [searchTerm, setSearchTerm] = useState(filters?.search || '');
    const [searchType, setSearchType] = useState(filters?.searchType || 'all');
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [isStageDropdownOpen, setIsStageDropdownOpen] = useState(false);

    // Stage options based on the provided requirements
    const stageOptions = [
        { value: '', label: 'All Stages' },
        { value: 'TICKET_RAISED', label: 'Ticket Raised' },
        { value: 'SERVICE_CENTER_ASSIGNED', label: 'Service Center Assigned' },
        { value: 'REQUEST_CLEARED_AT_FIELD', label: 'Request Cleared at Field' },
        { value: 'SENT_TO_SERVICE_CENTER', label: 'Sent to Service Center' },
        { value: 'SUBMITTED_TO_SERVICE_CENTER', label: 'Submitted to Service Center' },
        { value: 'RECEIVED_AT_SERVICE_CENTER', label: 'Received at Service Center' },
        { value: 'DIAGNOSIS_IN_PROGRESS', label: 'Diagnosis in Progress' },
        { value: 'SPARE_REQUESTED', label: 'Spare Requested' },
        { value: 'SPARE_APPROVED', label: 'Spare Approved' },
        { value: 'PARTIALY_SPARE_APPROVED', label: 'Partially Spare Approved' },
        { value: 'REPAIR_IN_PROGRESS', label: 'Repair in Progress' },
        { value: 'REPLACEMENT_IN_PROGRESS', label: 'Replacement in Progress' },
        { value: 'REPAIRED', label: 'Repaired' },
        { value: 'READY_FOR_DISPATCH', label: 'Ready for Dispatch' },
        { value: 'DELIVERED_TO_FIELD', label: 'Delivered to Field' },
        { value: 'FIELD_CLEARANCE_APPROVED', label: 'Field Clearance Approved' },
        { value: 'TICKET_CLOSED', label: 'Ticket Closed' }
    ];

    // Debounce the search term with 300ms delay
    const debouncedSearchTerm = useDebounce(searchTerm, 300);
    
    // Initialize from URL params on mount
    useEffect(() => {
        const statusParam = searchParams.get('status');
        const stageParam = searchParams.get('stage');
        const searchParam = searchParams.get('search');
        const searchTypeParam = searchParams.get('searchType');
        
        // Convert hyphens to underscores and uppercase
        if (statusParam) setActiveFilter(statusParam.replace(/-/g, '_').toUpperCase());
        if (stageParam) setActiveStageFilter(stageParam.replace(/-/g, '_').toUpperCase());
        if (searchParam) setSearchTerm(searchParam);
        if (searchTypeParam) setSearchType(searchTypeParam);
    }, []);
    
    const filterTabItems = [
        { id: '', label: 'All', shortLabel: 'All', key: 'ALL' },
        { id: 'OPEN', label: 'Open', shortLabel: 'Open', key: 'OPEN' },
        { id: 'IN_PROGRESS', label: 'In Progress', shortLabel: 'Progress', key: 'IN_PROGRESS' },
        { id: 'CLOSED', label: 'Closed', shortLabel: 'Closed', key: 'CLOSED' }
    ];

    // Handle filter changes
    const handleFilterChange = useCallback((status) => {
        setActiveFilter(status);
        setFilters({ status, stage: activeStageFilter, search: debouncedSearchTerm || '', searchType });
        setCurrentPage(0); // Reset to first page on filter change
        
        // Update URL params (convert underscores to hyphens for URL)
        const newParams = new URLSearchParams(searchParams);
        if (status) {
            newParams.set('status', status.toLowerCase().replace(/_/g, '-'));
        } else {
            newParams.delete('status');
        }
        setSearchParams(newParams);
    }, [activeStageFilter, debouncedSearchTerm, searchType, setFilters, setCurrentPage, searchParams, setSearchParams]);

    // Handle stage filter changes
    const handleStageFilterChange = useCallback((stage) => {
        setActiveStageFilter(stage);
        setFilters({ status: activeFilter, stage, search: debouncedSearchTerm || '', searchType });
        setCurrentPage(0); // Reset to first page on filter change
        setIsStageDropdownOpen(false);
        
        // Update URL params (convert underscores to hyphens for URL)
        const newParams = new URLSearchParams(searchParams);
        if (stage) {
            newParams.set('stage', stage.toLowerCase().replace(/_/g, '-'));
        } else {
            newParams.delete('stage');
        }
        setSearchParams(newParams);
    }, [activeFilter, debouncedSearchTerm, searchType, setFilters, setCurrentPage, searchParams, setSearchParams]);

    // Handle search changes
    const handleSearchChange = useCallback((search) => {
        setSearchTerm(search);
        // Don't immediately update filters - let the debounced effect handle it
    }, []);

    // Update filters when debounced search term changes
    useEffect(() => {
        // Only update if the values have actually changed and setFilters is available
        const currentSearch = debouncedSearchTerm || '';
        if (setFilters && (filters?.status !== activeFilter || filters?.stage !== activeStageFilter || filters?.search !== currentSearch || filters?.searchType !== searchType)) {
            setFilters({ status: activeFilter, stage: activeStageFilter, search: currentSearch, searchType });
            if (setCurrentPage) {
                setCurrentPage(0);
            }
            
            // Update URL params for search
            const newParams = new URLSearchParams(searchParams);
            if (currentSearch) {
                newParams.set('search', currentSearch);
            } else {
                newParams.delete('search');
            }
            if (searchType) {
                newParams.set('searchType', searchType);
            }
            setSearchParams(newParams);
        }
    }, [debouncedSearchTerm, activeFilter, activeStageFilter, searchType, filters?.status, filters?.stage, filters?.search, filters?.searchType, setFilters, setCurrentPage, searchParams, setSearchParams]);

    // Close stage dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (isStageDropdownOpen && !event.target.closest('[data-stage-dropdown]')) {
                setIsStageDropdownOpen(false);
            }
        };

        if (isStageDropdownOpen) {
            document.addEventListener('mousedown', handleClickOutside);
            return () => document.removeEventListener('mousedown', handleClickOutside);
        }
    }, [isStageDropdownOpen]);

    const headerVariants = {
        initial: { opacity: 0, y: -20 },
        animate: {
            opacity: 1,
            y: 0,
            transition: {
                duration: 0.5,
                ease: [0.25, 0.46, 0.45, 0.94]
            }
        }
    };

    const buttonVariants = {
        hover: {
            scale: 1.05,
            transition: { duration: 0.2 }
        },
        tap: {
            scale: 0.95,
            transition: { duration: 0.1 }
        }
    };

    return (
        <motion.header
            variants={headerVariants}
            initial="initial"
            animate="animate"
            className="bg-white md:bg-transparent border-b border-gray-200 shadow-sm md:shadow-none md:border-0"
        >
            {/* Main Header - Desktop & Mobile */}
            <div className="flex justify-between items-center px-4 sm:px-6 py-3 sm:py-4">
                {/* Left Section */}
                <div className="flex items-center space-x-2 sm:space-x-6">
                    {/* Title */}
                    <motion.h1
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.1 }}
                        className="text-lg sm:text-xl lg:text-2xl tracking-wide font-medium text-slate-700 uppercase"
                    >
                        Tickets
                    </motion.h1>

                    {/* Filter Tabs - Hidden on small screens */}
                         <motion.div
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: 0.2 }}
                            className="hidden lg:flex bg-gray-100 rounded-lg p-1"
                        >
                            {filterTabItems.map((filter, index) => (
                                <motion.button
                                    key={filter.id}
                                    variants={buttonVariants}
                                    whileHover="hover"
                                    whileTap="tap"
                                    onClick={() => handleFilterChange(filter.id)}
                                    className={`relative px-3 lg:px-4 py-2 text-sm font-medium rounded-md transition-all duration-200 ${activeFilter === filter.id
                                        ? 'bg-white text-blue-600 shadow-sm'
                                        : 'text-gray-600 hover:text-gray-900'
                                        }`}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.1 * (index + 1) }}
                                >
                                    <span className="hidden xl:inline">{filter.label}</span>
                                    <span className="xl:hidden">{filter.shortLabel}</span>
                                    {statusCount?.[filter.key] > 0 && (
                                        <motion.span
                                            initial={{ scale: 0 }}
                                            animate={{ scale: 1 }}
                                            transition={{ delay: 0.2 * (index + 1) }}
                                            className={`ml-1 lg:ml-2 px-1.5 lg:px-2 py-0.5 text-xs rounded-full ${activeFilter === filter.id
                                                ? 'bg-blue-100 text-blue-600'
                                                : 'bg-gray-200 text-gray-600'
                                                }`}
                                        >
                                            {statusCount?.[filter.key]}
                                        </motion.span>
                                    )}

                                    {activeFilter === filter.id && (
                                        <motion.div
                                            layoutId="activeTab"
                                            className="absolute inset-0 bg-white rounded-md shadow-sm"
                                            style={{ zIndex: -1 }}
                                        />
                                    )}
                                </motion.button>
                            ))}
                        </motion.div>

                    {/* Stage Filter Dropdown - Desktop */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.25 }}
                        className="hidden lg:block relative"
                        data-stage-dropdown
                    >
                        <motion.button
                            variants={buttonVariants}
                            whileHover="hover"
                            whileTap="tap"
                            onClick={() => setIsStageDropdownOpen(!isStageDropdownOpen)}
                            className="flex items-center gap-2 px-3 py-3 text-sm font-medium text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 hover:border-gray-300 transition-all duration-200"
                        >
                             <span className="text-gray-900">
                                {activeStageFilter ? stageOptions.find(s => s.value === activeStageFilter)?.label : 'All Stages'}
                            </span>
                            <ChevronDown className={`w-4 h-4 text-gray-500 transition-transform duration-200 ${
                                isStageDropdownOpen ? 'rotate-180' : ''
                            }`} />
                        </motion.button>

                        <AnimatePresence>
                            {isStageDropdownOpen && (
                                <motion.div
                                    initial={{ opacity: 0, y: -10, scale: 0.95 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: -10, scale: 0.95 }}
                                    transition={{ duration: 0.2 }}
                                    className="absolute top-full right-0 mt-1 sm:min-w-80 bg-white border border-gray-200 rounded-lg shadow-lg z-50 max-h-96 overflow-y-auto"
                                >
                                    {stageOptions.map((stage, index) => (
                                        <motion.button
                                            key={stage.value}
                                            initial={{ opacity: 0, x: -10 }}
                                            animate={{ opacity: 1, x: 0 }}
                                            transition={{ delay: index * 0.02 }}
                                            onClick={() => handleStageFilterChange(stage.value)}
                                            className={`w-full text-left px-4 py-3 text-xs sm:text-sm hover:bg-gray-50 transition-colors duration-150 ${
                                                activeStageFilter === stage.value
                                                    ? 'bg-blue-50 text-blue-600 font-medium'
                                                    : 'text-gray-700'
                                            } ${
                                                index === 0 ? 'rounded-t-lg' : ''
                                            } ${
                                                index === stageOptions.length - 1 ? 'rounded-b-lg' : 'border-b border-gray-100'
                                            }`}
                                        >
                                            {stage.label}
                                        </motion.button>
                                    ))}
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </motion.div>
                 </div>

                {/* Right Section */}
                <div className="flex items-center space-x-2 sm:space-x-3">
                    {/* Search Type Select - Desktop */}
                    <motion.select
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.25 }}
                        value={searchType}
                        onChange={(e) => setSearchType(e.target.value)}
                        className="hidden md:block px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                    >
                        <option value="all">All Fields</option>
                        <option value="ticket">Ticket Code / No</option>
                        <option value="controller">Controller Number</option>
                        <option value="imeinumber">IMEI Number</option>
                    </motion.select>

                    {/* Search Input - Desktop */}
                         <motion.div
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: 0.3 }}
                            className="hidden md:block relative"
                        >
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                            <motion.input
                                whileFocus={{ scale: 1.02 }}
                                type="search"
                                placeholder="Search tickets..."
                                value={searchTerm}
                                onChange={(e) => handleSearchChange(e.target.value)}
                                className="pl-10 pr-4 py-2 w-48 lg:w-64 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                            />
                        </motion.div>
 
                         <motion.button
                            variants={buttonVariants}
                            whileHover="hover"
                            whileTap="tap"
                            onClick={() => setIsSearchOpen(!isSearchOpen)}
                            className="md:hidden flex items-center justify-center w-10 h-10 text-gray-600 hover:text-gray-900 bg-gray-50 hover:bg-gray-100 rounded-lg border border-gray-200 hover:border-gray-300 transition-all duration-200"
                        >
                            <Search className="w-4 h-4" />
                        </motion.button>
                     {/* Filter Button - Mobile & Tablet */}
                         <motion.button
                            variants={buttonVariants}
                            whileHover="hover"
                            whileTap="tap"
                            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: 0.4 }}
                            className="lg:hidden flex items-center justify-center w-10 h-10 text-gray-600 hover:text-gray-900 bg-gray-50 hover:bg-gray-100 rounded-lg border border-gray-200 hover:border-gray-300 transition-all duration-200"
                        >
                            {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Filter className="w-5 h-5" />}
                        </motion.button>

                    {/* Export Excel Button (Macsoft roles only) */}
                    {isMacsoftRole && (
                        <motion.button
                            variants={buttonVariants}
                            whileHover={!isExporting ? "hover" : {}}
                            whileTap={!isExporting ? "tap" : {}}
                            onClick={handleOpenExportModal}
                            disabled={isExporting}
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: 0.45 }}
                            className="flex items-center cursor-pointer gap-1 sm:gap-2 px-3 sm:px-4 py-2 text-sm font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg shadow-sm hover:shadow-md transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                            title="Export Tickets to Excel by Date or Date Range"
                        >
                            {isExporting ? (
                                <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                            ) : (
                                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                            )}
                            <span className="hidden sm:inline">Export</span>
                            <span className="sm:hidden">Export</span>
                        </motion.button>
                    )}

                     {/* Create Ticket Button */}
                    <NavLink to="/tickets/new" >
                        <motion.button
                            variants={buttonVariants}
                            whileHover="hover"
                            whileTap="tap"
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: 0.5 }}
                            className="flex items-center cursor-pointer gap-1 sm:gap-2 px-3 sm:px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm hover:shadow-md transition-all duration-200"
                        >
                            <Plus className="w-4 h-4" />
                            <span className="hidden sm:inline">Create Ticket</span>
                            <span className="sm:hidden">Create</span>
                        </motion.button>
                    </NavLink>

                </div>
            </div>

            {/* Mobile Search Bar */}
            <AnimatePresence>
                {isSearchOpen && (
                    <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.3 }}
                        className="md:hidden px-4 py-4 border-t border-gray-200"
                    >
                        <div className="space-y-2">
                            {/* Search Type Select - Mobile */}
                            <select
                                value={searchType}
                                onChange={(e) => setSearchType(e.target.value)}
                                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            >
                                <option value="all">All Fields</option>
                                <option value="ticket">Ticket No / Code</option>
                                <option value="controller">Controller No</option>
                                <option value="imeinumber">IMEI No</option>
                            </select>
                            
                            {/* Search Input - Mobile */}
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                                <input
                                    type="search"
                                    placeholder="Search tickets..."
                                    value={searchTerm}
                                    onChange={(e) => handleSearchChange(e.target.value)}
                                    className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                                    autoFocus
                                />
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Mobile Filter Menu */}
            <AnimatePresence>
                {isMobileMenuOpen && (
                    <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.3 }}
                        className="lg:hidden px-4 pb-4 border-t border-gray-200 bg-gray-50"
                    >
                        <div className="space-y-4 mt-4">
                            {/* Status Filter */}
                            <div>
                                <h3 className="text-sm font-medium text-gray-700 mb-2">Status</h3>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                    {filterTabItems.map((filter, index) => (
                                        <motion.button
                                            key={filter.id}
                                            variants={buttonVariants}
                                            whileHover="hover"
                                            whileTap="tap"
                                            onClick={() => {
                                                handleFilterChange(filter.id);
                                                setIsMobileMenuOpen(false);
                                            }}
                                            className={`flex items-center justify-between px-3 py-3 rounded-lg border transition-all duration-200 ${activeFilter === filter.id
                                                ? 'bg-blue-600 text-white border-blue-600 shadow-md'
                                                : 'bg-white text-gray-700 border-gray-200 hover:border-gray-300'
                                                }`}
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: 0.05 * index }}
                                        >
                                            <span className="text-sm font-medium">{filter.label}</span>
                                            {statusCount?.[filter.key] > 0 && (
                                                <span className={`px-2 py-1 text-xs rounded-full ${activeFilter === filter.id
                                                    ? 'bg-blue-500 text-white'
                                                    : 'bg-gray-100 text-gray-600'
                                                    }`}>
                                                    {statusCount?.[filter.key]}
                                                </span>
                                            )}
                                        </motion.button>
                                    ))}
                                </div>
                            </div>

                            {/* Stage Filter */}
                            <div>
                                <h3 className="text-sm font-medium text-gray-700 mb-2">Stage</h3>
                                <select
                                    value={activeStageFilter}
                                    onChange={(e) => {
                                        handleStageFilterChange(e.target.value);
                                        setIsMobileMenuOpen(false);
                                    }}
                                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                                >
                                    {stageOptions.map((stage) => (
                                        <option key={stage.value} value={stage.value}>
                                            {stage.label}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Mobile Export Button (Macsoft roles only) */}
                            {isMacsoftRole && (
                                <div className="pt-2">
                                    <button
                                        onClick={() => {
                                            setIsMobileMenuOpen(false);
                                            handleOpenExportModal();
                                        }}
                                        disabled={isExporting}
                                        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg shadow-sm transition-all duration-200 disabled:opacity-50"
                                    >
                                        {isExporting ? (
                                            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                                        ) : (
                                            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                                        )}
                                        <span>Export Tickets (.xlsx)</span>
                                    </button>
                                </div>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Export Tickets Date / Date Range Dialog */}
            <Dialog open={isExportModalOpen} onOpenChange={setIsExportModalOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-gray-900">
                            <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                            Export Tickets to Excel
                        </DialogTitle>
                        <DialogDescription className="text-gray-500">
                            Select a specific date or a date range to export ticket activity.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4 py-4">
                        {/* Mode Switcher */}
                        <div className="grid grid-cols-2 gap-2 p-1 bg-gray-100 rounded-lg">
                            <button
                                type="button"
                                onClick={() => {
                                    setExportMode('single');
                                    setExportValidationError('');
                                }}
                                className={`flex items-center justify-center gap-1.5 py-2 text-sm font-medium rounded-md transition-all cursor-pointer ${
                                    exportMode === 'single'
                                        ? 'bg-white text-gray-900 shadow-sm'
                                        : 'text-gray-600 hover:text-gray-900'
                                }`}
                            >
                                <Calendar className="w-4 h-4" />
                                Single Date
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setExportMode('range');
                                    setExportValidationError('');
                                }}
                                className={`flex items-center justify-center gap-1.5 py-2 text-sm font-medium rounded-md transition-all cursor-pointer ${
                                    exportMode === 'range'
                                        ? 'bg-white text-gray-900 shadow-sm'
                                        : 'text-gray-600 hover:text-gray-900'
                                }`}
                            >
                                <Calendar className="w-4 h-4" />
                                Date Range
                            </button>
                        </div>

                        {/* Date Inputs */}
                        {exportMode === 'single' ? (
                            <div className="space-y-1.5">
                                <label className="block text-sm font-medium text-gray-700">
                                    Select Date
                                </label>
                                <input
                                    type="date"
                                    value={exportDate}
                                    max={todayDateStr}
                                    onChange={(e) => {
                                        setExportDate(e.target.value);
                                        setExportValidationError('');
                                    }}
                                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                                />
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1.5">
                                    <label className="block text-sm font-medium text-gray-700">
                                        From Date
                                    </label>
                                    <input
                                        type="date"
                                        value={exportStartDate}
                                        max={exportEndDate || todayDateStr}
                                        onChange={(e) => {
                                            setExportStartDate(e.target.value);
                                            setExportValidationError('');
                                        }}
                                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="block text-sm font-medium text-gray-700">
                                        To Date
                                    </label>
                                    <input
                                        type="date"
                                        value={exportEndDate}
                                        min={exportStartDate || undefined}
                                        max={todayDateStr}
                                        onChange={(e) => {
                                            setExportEndDate(e.target.value);
                                            setExportValidationError('');
                                        }}
                                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                                    />
                                </div>
                            </div>
                        )}

                        {/* Optional Status Filter */}
                        <div className="space-y-1.5">
                            <label className="block text-sm font-medium text-gray-700">
                                Ticket Status (Optional)
                            </label>
                            <select
                                value={exportStatus}
                                onChange={(e) => setExportStatus(e.target.value)}
                                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                            >
                                <option value="">All Statuses</option>
                                <option value="OPEN">Open</option>
                                <option value="IN_PROGRESS">In Progress</option>
                                <option value="CLOSED">Closed</option>
                            </select>
                        </div>

                        {exportValidationError && (
                            <p className="text-xs font-medium text-red-600">
                                {exportValidationError}
                            </p>
                        )}
                    </div>

                    <DialogFooter className="gap-2 sm:gap-0">
                        <button
                            type="button"
                            onClick={() => setIsExportModalOpen(false)}
                            disabled={isExporting}
                            className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={handleExport}
                            disabled={isExporting}
                            className="flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                        >
                            {isExporting ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    Exporting...
                                </>
                            ) : (
                                <>
                                    <FileSpreadsheet className="w-4 h-4" />
                                    Export Excel
                                </>
                            )}
                        </button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </motion.header>
    );
}