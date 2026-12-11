import { Check, CheckSquare, FolderKanban, ShieldCheck, Sliders } from 'lucide-react';
import {
  ADMIN_PERMISSION_META,
  ADMIN_PERMISSION_PRESETS,
  ALL_CMS_PERMISSIONS,
  ALL_OPS_PERMISSIONS,
  type AdminPermissionKey,
} from '../../lib/adminPermissions';

interface AdminTaskPermissionsPickerProps {
  selectedPermissions: AdminPermissionKey[];
  onChange: (next: AdminPermissionKey[]) => void;
  disabled?: boolean;
  isTargetSuperAdmin?: boolean;
  compact?: boolean;
}

export function AdminTaskPermissionsPicker({
  selectedPermissions,
  onChange,
  disabled = false,
  isTargetSuperAdmin = false,
  compact = false,
}: AdminTaskPermissionsPickerProps) {
  const permSet = new Set(selectedPermissions);

  const togglePermission = (key: AdminPermissionKey) => {
    if (disabled || isTargetSuperAdmin) return;
    if (permSet.has(key)) {
      onChange(selectedPermissions.filter((p) => p !== key));
    } else {
      onChange([...selectedPermissions, key]);
    }
  };

  const applyPreset = (perms: AdminPermissionKey[]) => {
    if (disabled || isTargetSuperAdmin) return;
    onChange([...perms]);
  };

  const toggleGroup = (keys: AdminPermissionKey[]) => {
    if (disabled || isTargetSuperAdmin) return;
    const allSelected = keys.every((k) => permSet.has(k));
    if (allSelected) {
      const removeSet = new Set(keys);
      onChange(selectedPermissions.filter((p) => !removeSet.has(p)));
    } else {
      const merged = new Set([...selectedPermissions, ...keys]);
      onChange(Array.from(merged));
    }
  };

  if (isTargetSuperAdmin) {
    return (
      <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/25 p-4 flex items-start gap-3">
        <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
            Super Administrator Full Authority
          </p>
          <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80 leading-relaxed">
            Super Admins automatically have unrestricted access to all Content CMS sections, operations, and administrator management. Switch the base role to &ldquo;Admin&rdquo; or &ldquo;Content Editor&rdquo; to restrict specific tasks.
          </p>
        </div>
      </div>
    );
  }

  const cmsItems = ADMIN_PERMISSION_META.filter((m) => m.group === 'cms');
  const opsItems = ADMIN_PERMISSION_META.filter((m) => m.group === 'operations');
  const allCmsChecked = ALL_CMS_PERMISSIONS.every((k) => permSet.has(k));
  const allOpsChecked = ALL_OPS_PERMISSIONS.every((k) => permSet.has(k));

  return (
    <div className="space-y-4">
      {/* Quick Presets Bar */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF]">
            <Sliders className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#FFA500]" />
            <span>Quick Task Presets</span>
          </span>
          <span className="text-[11px] font-mono tabular-nums font-semibold text-[#475569] dark:text-[#BDBDBD]">
            {selectedPermissions.length} / {ADMIN_PERMISSION_META.length} selected
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {ADMIN_PERMISSION_PRESETS.map((preset) => {
            const isExactMatch =
              preset.permissions.length === selectedPermissions.length &&
              preset.permissions.every((p) => permSet.has(p));
            return (
              <button
                key={preset.id}
                type="button"
                disabled={disabled}
                onClick={() => applyPreset(preset.permissions)}
                title={preset.subtitle}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                  isExactMatch
                    ? 'border-[#2563EB] bg-[#2563EB] text-[#FFFFFF] dark:border-[#FFA500] dark:bg-[#FFA500] dark:text-[#0B0B0B]'
                    : 'border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] text-[#0F172A] dark:text-[#E5E5E5] hover:border-[#2563EB] dark:hover:border-[#FFA500]'
                }`}
              >
                {isExactMatch && <Check className="h-3 w-3 shrink-0" />}
                <span>{preset.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            disabled={disabled || selectedPermissions.length === 0}
            onClick={() => onChange([])}
            className="rounded-lg border border-[#DBEAFE] dark:border-[#333333] px-2.5 py-1.5 text-xs font-semibold text-[#64748B] dark:text-[#BDBDBD] hover:text-red-600 dark:hover:text-red-400 cursor-pointer disabled:opacity-40"
          >
            Clear All
          </button>
        </div>
      </div>

      {/* Granular Permission Matrices */}
      <div className={`grid grid-cols-1 gap-4 ${compact ? '' : 'xl:grid-cols-2'}`}>
        {/* Content Library Sections */}
        <div className="rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2 pb-1 border-b border-[#DBEAFE] dark:border-[#262626]">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF]">
              <FolderKanban className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#FFA500]" />
              <span>Content Library Sections</span>
            </span>
            <button
              type="button"
              disabled={disabled}
              onClick={() => toggleGroup(ALL_CMS_PERMISSIONS)}
              className="text-[11px] font-bold text-[#2563EB] dark:text-[#FFA500] hover:underline cursor-pointer"
            >
              {allCmsChecked ? 'Deselect All' : 'Select All'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {cmsItems.map((item) => {
              const checked = permSet.has(item.key);
              return (
                <label
                  key={item.key}
                  className={`flex items-start gap-2.5 rounded-lg border p-2.5 cursor-pointer transition-colors ${
                    checked
                      ? 'border-[#2563EB] bg-[#EFF6FF] dark:border-[#FFA500] dark:bg-[#FFA500]/10'
                      : 'border-[#DBEAFE] dark:border-[#262626] bg-[#FFFFFF] dark:bg-[#171717] hover:border-[#93C5FD] dark:hover:border-[#444444]'
                  }`}
                >
                  <input
                    type="checkbox"
                    disabled={disabled}
                    checked={checked}
                    onChange={() => togglePermission(item.key)}
                    className="mt-0.5 h-4 w-4 rounded accent-[#2563EB] dark:accent-[#FFA500] shrink-0"
                  />
                  <span className="min-w-0">
                    <span className="block text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                      {item.label}
                    </span>
                    <span className="block text-[11px] leading-snug text-[#475569] dark:text-[#BDBDBD]">
                      {item.description}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Platform Operations */}
        <div className="rounded-xl border border-[#DBEAFE] dark:border-[#333333] bg-[#F8FAFC] dark:bg-[#0B0B0B] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2 pb-1 border-b border-[#DBEAFE] dark:border-[#262626]">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF]">
              <CheckSquare className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#FFA500]" />
              <span>Platform Operations</span>
            </span>
            <button
              type="button"
              disabled={disabled}
              onClick={() => toggleGroup(ALL_OPS_PERMISSIONS)}
              className="text-[11px] font-bold text-[#2563EB] dark:text-[#FFA500] hover:underline cursor-pointer"
            >
              {allOpsChecked ? 'Deselect All' : 'Select All'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {opsItems.map((item) => {
              const checked = permSet.has(item.key);
              return (
                <label
                  key={item.key}
                  className={`flex items-start gap-2.5 rounded-lg border p-2.5 cursor-pointer transition-colors ${
                    checked
                      ? 'border-[#2563EB] bg-[#EFF6FF] dark:border-[#FFA500] dark:bg-[#FFA500]/10'
                      : 'border-[#DBEAFE] dark:border-[#262626] bg-[#FFFFFF] dark:bg-[#171717] hover:border-[#93C5FD] dark:hover:border-[#444444]'
                  }`}
                >
                  <input
                    type="checkbox"
                    disabled={disabled}
                    checked={checked}
                    onChange={() => togglePermission(item.key)}
                    className="mt-0.5 h-4 w-4 rounded accent-[#2563EB] dark:accent-[#FFA500] shrink-0"
                  />
                  <span className="min-w-0">
                    <span className="block text-xs font-bold text-[#0F172A] dark:text-[#FFFFFF]">
                      {item.label}
                    </span>
                    <span className="block text-[11px] leading-snug text-[#475569] dark:text-[#BDBDBD]">
                      {item.description}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
