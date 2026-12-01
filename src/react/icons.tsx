/**
 * SVG icons for the toolbar.
 *
 * Provenance:
 * - The following icons are derived from Feather Icons (https://feathericons.com),
 *   licensed under the MIT License (c) Cole Bemis and other contributors:
 *   BoldIcon, ItalicIcon, UnderlineIcon, StrikethroughIcon, LinkIcon,
 *   AlignLeftIcon, AlignCenterIcon, AlignRightIcon, AlignJustifyIcon, IndentIcon,
 *   OutdentIcon, ImageIcon, VideoIcon, CodeIcon, HorizontalRuleIcon, UndoIcon,
 *   RedoIcon, MentionIcon, CommentIcon, TrackChangesIcon, FullscreenIcon,
 *   DarkModeIcon, LightModeIcon.
 *   (RemoveLinkIcon is a Feather-derived link path plus an added slash line;
 *   BulletListIcon is a Feather-style list composed with custom circles.)
 * - All other icons in this file are original to this project.
 *
 * See THIRD_PARTY_NOTICES.md for the full Feather Icons copyright and licence.
 */
import React from 'react';

interface IconProps {
  size?: number;
  className?: string;
}

const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

export const BoldIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><path d="M6 12h9a4 4 0 0 0 0-8H6v16h10a4 4 0 0 0 0-8H6" /></svg>
);

export const ItalicIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><line x1="19" y1="4" x2="10" y2="20" /><line x1="14" y1="4" x2="5" y2="4" /><line x1="19" y1="20" x2="10" y2="20" /></svg>
);

export const UnderlineIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><path d="M6 3v7a6 6 0 0 0 12 0V3" /><line x1="4" y1="21" x2="20" y2="21" /></svg>
);

export const StrikethroughIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><path d="M16 4H9a3 3 0 0 0-2.83 4" /><path d="M14 12a4 4 0 0 1 0 8H6" /><line x1="4" y1="12" x2="20" y2="12" /></svg>
);

export const SuperscriptIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><path d="M4 20h16" /><path d="M6 16l4-8 4 8" /><path d="M14 4h4" /></svg>
);

export const SubscriptIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><path d="M4 4h16" /><path d="M6 8l4 8 4-8" /><path d="M14 20h4" /></svg>
);

export const LinkIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>
);

export const RemoveLinkIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /><line x1="4" y1="4" x2="20" y2="20" /></svg>
);

export const AlignLeftIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><line x1="17" y1="10" x2="3" y2="10" /><line x1="21" y1="6" x2="3" y2="6" /><line x1="21" y1="14" x2="3" y2="14" /><line x1="17" y1="18" x2="3" y2="18" /></svg>
);

export const AlignCenterIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><line x1="18" y1="10" x2="6" y2="10" /><line x1="21" y1="6" x2="3" y2="6" /><line x1="21" y1="14" x2="3" y2="14" /><line x1="18" y1="18" x2="6" y2="18" /></svg>
);

export const AlignRightIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><line x1="21" y1="10" x2="7" y2="10" /><line x1="21" y1="6" x2="3" y2="6" /><line x1="21" y1="14" x2="3" y2="14" /><line x1="21" y1="18" x2="7" y2="18" /></svg>
);

export const AlignJustifyIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><line x1="21" y1="10" x2="3" y2="10" /><line x1="21" y1="6" x2="3" y2="6" /><line x1="21" y1="14" x2="3" y2="14" /><line x1="21" y1="18" x2="3" y2="18" /></svg>
);

export const IndentIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><line x1="21" y1="6" x2="11" y2="6" /><line x1="21" y1="12" x2="11" y2="12" /><line x1="21" y1="18" x2="11" y2="18" /><polygon points="3 10 7 12 3 14" /></svg>
);

export const OutdentIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><line x1="21" y1="6" x2="11" y2="6" /><line x1="21" y1="12" x2="11" y2="12" /><line x1="21" y1="18" x2="11" y2="18" /><polygon points="7 10 3 12 7 14" /></svg>
);

export const BulletListIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><circle cx="4" cy="6" r="1" /><circle cx="4" cy="12" r="1" /><circle cx="4" cy="18" r="1" /><line x1="9" y1="6" x2="21" y2="6" /><line x1="9" y1="12" x2="21" y2="12" /><line x1="9" y1="18" x2="21" y2="18" /></svg>
);

export const NumberedListIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><line x1="10" y1="6" x2="21" y2="6" /><line x1="10" y1="12" x2="21" y2="12" /><line x1="10" y1="18" x2="21" y2="18" /><path d="M4 6h1v4" /><path d="M4 10h2" /><path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1" /></svg>
);

export const TaskListIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><rect x="3" y="4" width="5" height="5" rx="1" /><rect x="3" y="14" width="5" height="5" rx="1" /><line x1="11" y1="6.5" x2="21" y2="6.5" /><line x1="11" y1="16.5" x2="21" y2="16.5" /></svg>
);

export const TableIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><rect x="3" y="3" width="18" height="18" rx="2" /><line x1="3" y1="9" x2="21" y2="9" /><line x1="3" y1="15" x2="21" y2="15" /><line x1="9" y1="3" x2="9" y2="21" /><line x1="15" y1="3" x2="15" y2="21" /></svg>
);

export const ImageIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 15-5-5L5 21" /></svg>
);

export const VideoIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><polygon points="23 7 16 12 23 17 23 7" /><rect x="1" y="5" width="15" height="14" rx="2" /></svg>
);

export const QuoteIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z" /><path d="M15 21c3 0 7-1 7-8V5c0-1.25-.757-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v3c0 1 0 1 1 1z" /></svg>
);

export const CodeIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><polyline points="16 18 22 12 16 6" /><polyline points="8 6 2 12 8 18" /></svg>
);

export const HorizontalRuleIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><line x1="5" y1="12" x2="19" y2="12" /></svg>
);

export const UndoIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><path d="M3 7v6h6" /><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" /></svg>
);

export const RedoIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><path d="M21 7v6h-6" /><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3L21 13" /></svg>
);

export const MentionIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><circle cx="12" cy="12" r="4" /><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8" /></svg>
);

export const ClearFormattingIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><path d="M4 7V4h16v3" /><path d="M9 20h6" /><path d="M12 4v16" /></svg>
);

export const Heading1Icon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><path d="M6 12h12" /><path d="M6 6v12" /><path d="M18 6v12" /></svg>
);

export const Heading2Icon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><path d="M4 18V6l4 6 4-6v12" /><path d="M15 12h6" /><path d="M15 6h4" /><path d="M15 18h4" /></svg>
);

export const Heading3Icon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><path d="M4 18V6l4 6 4-6v12" /><path d="M15 12h6" /><path d="M15 6h4" /><path d="M15 18h4" /></svg>
);

export const SlashCommandIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><line x1="4" y1="4" x2="20" y2="20" /></svg>
);

export const TableRowIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><rect x="3" y="3" width="18" height="18" rx="2" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="12" y1="3" x2="12" y2="9" /><line x1="12" y1="15" x2="12" y2="21" /></svg>
);

export const TableColumnIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><rect x="3" y="3" width="18" height="18" rx="2" /><line x1="12" y1="3" x2="12" y2="21" /><line x1="3" y1="12" x2="9" y2="12" /><line x1="15" y1="12" x2="21" y2="12" /></svg>
);

export const MergeCellsIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><rect x="3" y="3" width="18" height="18" rx="2" /><line x1="12" y1="3" x2="12" y2="21" /></svg>
);

export const SplitCellsIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><rect x="3" y="3" width="18" height="18" rx="2" /><line x1="12" y1="3" x2="12" y2="21" /><line x1="9" y1="12" x2="15" y2="12" /></svg>
);

export const HeaderRowIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><rect x="3" y="3" width="18" height="18" rx="2" /><line x1="3" y1="9" x2="21" y2="9" /><path d="M7 5.5h10" /></svg>
);

export const HeaderColumnIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><rect x="3" y="3" width="18" height="18" rx="2" /><line x1="9" y1="3" x2="9" y2="21" /><path d="M5.5 7v10" /></svg>
);

export const CommentIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
);

export const TrackChangesIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" /></svg>
);

export const FocusIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><circle cx="12" cy="12" r="3" /><path d="M12 2v3" /><path d="M12 19v3" /><path d="M2 12h3" /><path d="M19 12h3" /></svg>
);

export const FullscreenIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><path d="M8 3H5a2 2 0 0 0-2 2v3" /><path d="M21 8V5a2 2 0 0 0-2-2h-3" /><path d="M3 16v3a2 2 0 0 0 2 2h3" /><path d="M16 21h3a2 2 0 0 0 2-2v-3" /></svg>
);

export const SelectAllIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 9h6v6H9z" /></svg>
);

export const SourceIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><polyline points="16 18 22 12 16 6" /><polyline points="8 6 2 12 8 18" /></svg>
);

export const WordCountIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><path d="M4 7V4h16v3" /><path d="M9 20h6" /><path d="M12 4v16" /></svg>
);

export const DarkModeIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></svg>
);

export const LightModeIcon: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...base} width={size} height={size} className={className}><circle cx="12" cy="12" r="5" /><line x1="12" y1="1" x2="12" y2="3" /><line x1="12" y1="21" x2="12" y2="23" /><line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" /><line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" /><line x1="4.22" y1="19.78" x2="5.64" y2="18.36" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" /></svg>
);
