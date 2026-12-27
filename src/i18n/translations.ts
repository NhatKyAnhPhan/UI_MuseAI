import type { AppLanguage } from '../services/agentBridge';

export interface Translations {
  // Titlebar
  collapseSidebar: string;
  expandSidebar: string;
  browseFolder: string;
  tokensLabel: string;
  quotaTooltip: string;
  openCodeCostTooltip: string;
  settings: string;
  hideInspector: string;
  showInspector: string;
  estLabel: string;
  localFree: string;
  // Engine & Mode
  museEngine: string;
  openCodeEngine: string;
  modeFast: string;
  modeWonderFull: string;
  modeDefault: string;
  modeCustomLocal: string;
  // Sidebar
  newSession: string;
  recentSessions: string;
  noSessions: string;
  deleteSession: string;
  quickActions: string;
  checkUsage: string;
  checkCost: string;
  gitStatus: string;
  clearCache: string;
  msgShort: string;
  // Center stream
  emptyTitle: string;
  emptySubtitleMuse: string;
  emptySubtitleOpenCode: string;
  starterGitTitle: string;
  starterGitPrompt: string;
  starterHelperTitle: string;
  starterHelperPrompt: string;
  starterCacheTitle: string;
  starterCachePrompt: string;
  stoppedByUser: string;
  agentLogTitle: string;
  stepsLabel: string;
  stepLabel: string;
  actionDenied: string;
  argsLabel: string;
  outputLabel: string;
  // Approval Card
  permissionRequired: string;
  wantsToRun: string;
  riskLow: string;
  riskMedium: string;
  riskHigh: string;
  targetsLabel: string;
  approve: string;
  approveAll: string;
  deny: string;
  approved: string;
  approvedAll: string;
  denied: string;
  // Composer
  placeholderWaiting: string;
  placeholderPrefix: string;
  attachFile: string;
  imageSaving: string;
  imageSaveFailed: string;
  dropImageHint: string;
  statusIdle: string;
  statusRunning: string;
  statusWaiting: string;
  shortcutHint: string;
  send: string;
  stop: string;
  // Inspector
  jsonlTab: string;
  modifiedFilesTab: string;
  autoScrollOn: string;
  autoScrollOff: string;
  copyLogs: string;
  clearLogs: string;
  emptyLogs: string;
  emptyFiles: string;
  // Settings Modal
  settingsTitle: string;
  runtimeLabel: string;
  runtimeDesktop: string;
  runtimePreview: string;
  languageLabel: string;
  languageDesc: string;
  ambientGlowLabel: string;
  ambientGlowDesc: string;
  glowSubtle: string;
  glowVivid: string;
  autoScrollLabel: string;
  autoScrollDesc: string;
  museCliLabel: string;
  openCodeCliLabel: string;
  openCodeEndpointLabel: string;
  resetApprovalsLabel: string;
  resetBtn: string;
  // Toasts
  toastWorkspaceSet: string;
  toastQuotaRefreshed: string;
  toastOpenCodeRefreshed: string;
  toastApproveAll: string;
  toastDenied: string;
  toastApprovalsReset: string;
  toastEngineSwitched: string;
}

export const TRANSLATIONS: Record<AppLanguage, Translations> = {
  en: {
    collapseSidebar: 'Collapse sidebar',
    expandSidebar: 'Expand sidebar',
    browseFolder: 'Browse Folder',
    tokensLabel: 'tokens',
    quotaTooltip: 'Remaining quota — click to refresh',
    openCodeCostTooltip: 'Active model, provider & estimated cost — click to refresh',
    settings: 'Settings',
    hideInspector: 'Hide inspector panel',
    showInspector: 'Show inspector panel',
    estLabel: 'est.',
    localFree: 'Local',
    museEngine: 'Meta Muse',
    openCodeEngine: 'OpenCode',
    modeFast: 'Fast',
    modeWonderFull: 'Wonder Full',
    modeDefault: 'Default',
    modeCustomLocal: 'Custom API / Local',
    newSession: 'New Session',
    recentSessions: 'Recent Sessions',
    noSessions: 'No saved sessions yet. Start one above.',
    deleteSession: 'Delete session',
    quickActions: 'Quick Actions',
    checkUsage: 'Check Usage',
    checkCost: 'Check CLI Cost',
    gitStatus: 'Git Status',
    clearCache: 'Clear Cache',
    msgShort: 'msg',
    emptyTitle: 'Ready for your next change',
    emptySubtitleMuse:
      'Stream Meta Muse Code CLI commands, inspect JSONL tool logs, and approve sensitive operations inside',
    emptySubtitleOpenCode:
      'Run OpenCode CLI with cloud or local models, inspect JSONL tool calls, and review file diffs inside',
    starterGitTitle: 'Inspect repository status',
    starterGitPrompt: 'Check git status and summarize pending changes',
    starterHelperTitle: 'Draft a typed helper',
    starterHelperPrompt: 'Create a reusable retry helper with exponential backoff in TypeScript',
    starterCacheTitle: 'Clean build caches',
    starterCachePrompt: 'Clear local Vite and dist build caches',
    stoppedByUser: 'Generation stopped by user.',
    agentLogTitle: 'Agent Execution Log',
    stepsLabel: 'steps',
    stepLabel: 'step',
    actionDenied: 'Action denied',
    argsLabel: 'Arguments (JSONL)',
    outputLabel: 'Output',
    permissionRequired: 'Permission Required',
    wantsToRun: 'wants to run a command',
    riskLow: 'Low risk',
    riskMedium: 'Moderate risk',
    riskHigh: 'High risk',
    targetsLabel: 'Targets:',
    approve: 'Approve',
    approveAll: 'Approve All',
    deny: 'Deny',
    approved: 'Approved',
    approvedAll: 'Approved (Session All)',
    denied: 'Denied',
    placeholderWaiting: 'Respond to the approval card above to continue…',
    placeholderPrefix: 'Ask',
    attachFile: 'Attach file or paste screenshot (Ctrl+V)',
    imageSaving: 'Saving image…',
    imageSaveFailed: 'Could not attach image',
    dropImageHint: 'Drop image here to attach',
    statusIdle: 'Idle',
    statusRunning: 'Running...',
    statusWaiting: 'Waiting Approval',
    shortcutHint: 'Ctrl+Enter to send · Shift+Enter newline',
    send: 'Send',
    stop: 'Stop',
    jsonlTab: 'JSONL Stream',
    modifiedFilesTab: 'Modified Files',
    autoScrollOn: 'Auto-scroll enabled',
    autoScrollOff: 'Auto-scroll paused',
    copyLogs: 'Copy JSONL stream',
    clearLogs: 'Clear logs',
    emptyLogs: 'Stream cleared. Run a command or send a prompt to inspect JSONL events.',
    emptyFiles: 'No files modified in this session yet.',
    settingsTitle: 'Settings',
    runtimeLabel: 'Runtime',
    runtimeDesktop: 'Tauri Desktop · local CLI enabled',
    runtimePreview: 'Browser Preview · local CLI unavailable',
    languageLabel: 'Language',
    languageDesc: 'Choose interface display language',
    ambientGlowLabel: 'Ambient Backdrop',
    ambientGlowDesc: 'Adjust neon mesh glow behind glass panes',
    glowSubtle: 'Subtle',
    glowVivid: 'Vivid',
    autoScrollLabel: 'Auto-scroll JSONL Stream',
    autoScrollDesc: 'Keep inspector terminal pinned to newest events',
    museCliLabel: 'Meta Muse Code CLI Path',
    openCodeCliLabel: 'OpenCode CLI Path',
    openCodeEndpointLabel: 'OpenCode Custom / Local API Endpoint',
    resetApprovalsLabel: 'Reset remembered "Approve All" permission',
    resetBtn: 'Reset',
    toastWorkspaceSet: 'Workspace set to',
    toastQuotaRefreshed: 'Token quota refreshed',
    toastOpenCodeRefreshed: 'OpenCode status refreshed',
    toastApproveAll: 'Auto-approving commands for this session',
    toastDenied: 'Command denied',
    toastApprovalsReset: 'Approval memory reset',
    toastEngineSwitched: 'Switched engine to',
  },
  vi: {
    collapseSidebar: 'Thu gọn thanh bên',
    expandSidebar: 'Mở rộng thanh bên',
    browseFolder: 'Chọn thư mục',
    tokensLabel: 'token',
    quotaTooltip: 'Hạn mức còn lại — nhấn để làm mới',
    openCodeCostTooltip: 'Mô hình, nhà cung cấp & chi phí ước tính — nhấn để làm mới',
    settings: 'Cài đặt',
    hideInspector: 'Ẩn bảng kiểm tra',
    showInspector: 'Hiện bảng kiểm tra',
    estLabel: 'ước tính',
    localFree: 'Cục bộ',
    museEngine: 'Meta Muse',
    openCodeEngine: 'OpenCode',
    modeFast: 'Nhanh',
    modeWonderFull: 'Wonder Full',
    modeDefault: 'Mặc định',
    modeCustomLocal: 'API tùy chỉnh / Cục bộ',
    newSession: 'Phiên mới',
    recentSessions: 'Phiên gần đây',
    noSessions: 'Chưa có phiên nào. Hãy tạo mới ở trên.',
    deleteSession: 'Xóa phiên',
    quickActions: 'Thao tác nhanh',
    checkUsage: 'Kiểm tra hạn mức',
    checkCost: 'Kiểm tra chi phí CLI',
    gitStatus: 'Trạng thái Git',
    clearCache: 'Xóa bộ nhớ đệm',
    msgShort: 'tin',
    emptyTitle: 'Sẵn sàng cho thay đổi tiếp theo',
    emptySubtitleMuse:
      'Chạy Meta Muse Code CLI, xem nhật ký JSONL trực tiếp và phê duyệt lệnh quan trọng trong',
    emptySubtitleOpenCode:
      'Chạy OpenCode CLI với mô hình đám mây hoặc cục bộ, xem log JSONL và kiểm tra diff tệp trong',
    starterGitTitle: 'Kiểm tra trạng thái kho mã',
    starterGitPrompt: 'Check git status and summarize pending changes',
    starterHelperTitle: 'Tạo helper TypeScript',
    starterHelperPrompt: 'Create a reusable retry helper with exponential backoff in TypeScript',
    starterCacheTitle: 'Dọn bộ nhớ đệm build',
    starterCachePrompt: 'Clear local Vite and dist build caches',
    stoppedByUser: 'Đã dừng phản hồi theo yêu cầu người dùng.',
    agentLogTitle: 'Nhật ký thực thi tác nhân',
    stepsLabel: 'bước',
    stepLabel: 'bước',
    actionDenied: 'Đã từ chối lệnh',
    argsLabel: 'Tham số (JSONL)',
    outputLabel: 'Kết quả đầu ra',
    permissionRequired: 'Cần phê duyệt',
    wantsToRun: 'muốn chạy lệnh sau',
    riskLow: 'Rủi ro thấp',
    riskMedium: 'Rủi ro trung bình',
    riskHigh: 'Rủi ro cao',
    targetsLabel: 'Mục tiêu:',
    approve: 'Phê duyệt',
    approveAll: 'Duyệt tất cả',
    deny: 'Từ chối',
    approved: 'Đã phê duyệt',
    approvedAll: 'Đã duyệt tất cả (cả phiên)',
    denied: 'Đã từ chối',
    placeholderWaiting: 'Vui lòng phản hồi thẻ phê duyệt phía trên để tiếp tục…',
    placeholderPrefix: 'Hỏi',
    attachFile: 'Đính kèm tệp hoặc dán ảnh chụp màn hình (Ctrl+V)',
    imageSaving: 'Đang lưu ảnh…',
    imageSaveFailed: 'Không thể đính kèm ảnh',
    dropImageHint: 'Thả ảnh vào đây để đính kèm',
    statusIdle: 'Chờ lệnh',
    statusRunning: 'Đang chạy...',
    statusWaiting: 'Chờ phê duyệt',
    shortcutHint: 'Ctrl+Enter để gửi · Shift+Enter xuống dòng',
    send: 'Gửi',
    stop: 'Dừng',
    jsonlTab: 'Luồng JSONL',
    modifiedFilesTab: 'Tệp đã sửa',
    autoScrollOn: 'Tự động cuộn đang bật',
    autoScrollOff: 'Tạm dừng tự động cuộn',
    copyLogs: 'Sao chép luồng JSONL',
    clearLogs: 'Xóa nhật ký',
    emptyLogs: 'Đã xóa log. Hãy gửi yêu cầu để xem luồng sự kiện JSONL.',
    emptyFiles: 'Chưa có tệp nào được chỉnh sửa trong phiên này.',
    settingsTitle: 'Cài đặt',
    runtimeLabel: 'Môi trường',
    runtimeDesktop: 'Tauri Desktop · đã bật CLI cục bộ',
    runtimePreview: 'Xem trước trình duyệt · không có CLI cục bộ',
    languageLabel: 'Ngôn ngữ',
    languageDesc: 'Chọn ngôn ngữ hiển thị giao diện',
    ambientGlowLabel: 'Hiệu ứng nền',
    ambientGlowDesc: 'Điều chỉnh ánh sáng nền phía sau các khung kính mờ',
    glowSubtle: 'Nhẹ nhàng',
    glowVivid: 'Rõ nét',
    autoScrollLabel: 'Tự cuộn luồng JSONL',
    autoScrollDesc: 'Luôn cuộn bảng kiểm tra đến sự kiện mới nhất',
    museCliLabel: 'Đường dẫn Meta Muse Code CLI',
    openCodeCliLabel: 'Đường dẫn OpenCode CLI',
    openCodeEndpointLabel: 'Địa chỉ API tùy chỉnh / Cục bộ cho OpenCode',
    resetApprovalsLabel: 'Đặt lại quyền "Duyệt tất cả" đã ghi nhớ',
    resetBtn: 'Đặt lại',
    toastWorkspaceSet: 'Đã chuyển thư mục sang',
    toastQuotaRefreshed: 'Đã làm mới hạn mức token',
    toastOpenCodeRefreshed: 'Đã làm mới trạng thái OpenCode',
    toastApproveAll: 'Tự động phê duyệt lệnh cho phiên này',
    toastDenied: 'Đã từ chối thực thi lệnh',
    toastApprovalsReset: 'Đã đặt lại bộ nhớ phê duyệt',
    toastEngineSwitched: 'Đã chuyển sang',
  },
};
