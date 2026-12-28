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
  // CLI Errors
  errorQuotaTitle: string;
  errorGenericTitle: string;
  errorRecoversAt: string;
  errorReadyToRetry: string;
  errorHintQuota: string;
  errorClose: string;
  errorToastQuota: string;
  errorToastGeneric: string;
  // Interactive prompts (permissions & questions)
  interactivePermissionTitle: string;
  interactiveAllowOnce: string;
  interactiveAllowAlways: string;
  interactiveReject: string;
  interactiveActionLabel: string;
  interactiveResourcesLabel: string;
  interactiveQuestionTitle: string;
  interactiveSubmit: string;
  interactiveCancel: string;
  interactiveTextPlaceholder: string;
  interactiveRespondHint: string;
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
  // View switcher
  tabChat: string;
  tabWorkspace: string;
  // Workspace / Explorer
  loading: string;
  retry: string;
  explorerTitle: string;
  refreshExplorer: string;
  emptyFolder: string;
  workspaceTabHint: string;
  workspaceEmptyTitle: string;
  workspaceEmptyDesc: string;
  workspaceWelcomeTitle: string;
  workspaceWelcomeDesc: string;
  toggleExplorer: string;
  closeTab: string;
  // Code viewer
  copyCode: string;
  wordWrap: string;
  linesLabel: string;
  binaryFile: string;
  fileTruncated: string;
  // Document preview
  openExternally: string;
  viewSource: string;
  unsupportedPreviewTitle: string;
  unsupportedPreview: string;
  legacyOfficeTitle: string;
  legacyOfficeHint: string;
  pdfLoadFailed: string;
  previousPage: string;
  nextPage: string;
  zoomIn: string;
  zoomOut: string;
  workbookLoadFailed: string;
  emptySheet: string;
  tableTruncated: string;
  presentationLoadFailed: string;
  documentLoadFailed: string;
  // Localhost preview
  openPreview: string;
  previewTabTitle: string;
  previewUrlPlaceholder: string;
  previewGo: string;
  previewReload: string;
  previewOpenBrowser: string;
  previewInvalidUrl: string;
  previewEmptyTitle: string;
  previewEmptyDesc: string;
  deviceDesktop: string;
  deviceTablet: string;
  deviceMobile: string;
  // Terminal
  terminalTitle: string;
  showTerminal: string;
  hideTerminal: string;
  terminalNew: string;
  terminalClose: string;
  terminalClear: string;
  terminalStop: string;
  terminalPlaceholder: string;
  terminalRunning: string;
  terminalWelcome: string;
  terminalStopped: string;
  resizeTerminal: string;
}

export const TRANSLATIONS: Record<AppLanguage, Translations> = {
  en: {
    collapseSidebar: 'Collapse sidebar',
    expandSidebar: 'Expand sidebar',
    browseFolder: 'Browse Folder',
    tokensLabel: 'tokens',
    quotaTooltip: 'Remaining quota — click to refresh',
    openCodeCostTooltip: 'CLI-reported model and cost only; remaining provider quota is unavailable here. Click to refresh.',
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
    errorQuotaTitle: 'Usage / token limit reached',
    errorGenericTitle: 'CLI reported an error',
    errorRecoversAt: 'Estimated recovery',
    errorReadyToRetry: 'Limit window has passed — you can try again now',
    errorHintQuota: 'Switch to an available model, connect a provider, or wait until the reset time above.',
    errorClose: 'Dismiss',
    errorToastQuota: 'Usage limit reached — check recovery time',
    errorToastGeneric: 'CLI error — see details above',
    interactivePermissionTitle: 'OpenCode requests permission',
    interactiveAllowOnce: 'Allow once',
    interactiveAllowAlways: 'Always allow',
    interactiveReject: 'Reject',
    interactiveActionLabel: 'Action',
    interactiveResourcesLabel: 'Targets',
    interactiveQuestionTitle: 'OpenCode needs your choice',
    interactiveSubmit: 'Submit answer',
    interactiveCancel: 'Cancel',
    interactiveTextPlaceholder: 'Type your answer…',
    interactiveRespondHint: 'Choose an option below to continue the run',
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
    tabChat: 'Chat',
    tabWorkspace: 'Workspace',
    loading: 'Loading…',
    retry: 'Retry',
    explorerTitle: 'Explorer',
    refreshExplorer: 'Refresh files',
    emptyFolder: 'Empty folder',
    workspaceTabHint: 'Open a file from the explorer',
    workspaceEmptyTitle: 'Open a project folder',
    workspaceEmptyDesc:
      'Choose a folder to browse files, view source code and documents, run a localhost preview, and use the terminal.',
    workspaceWelcomeTitle: 'Your workspace is ready',
    workspaceWelcomeDesc:
      'Pick a file in the Explorer to view its code or preview documents, open the localhost preview, or run commands in the terminal below.',
    toggleExplorer: 'Toggle explorer',
    closeTab: 'Close tab',
    copyCode: 'Copy code',
    wordWrap: 'Toggle word wrap',
    linesLabel: 'lines',
    binaryFile: 'This file looks like binary data and cannot be shown as text.',
    fileTruncated: 'File is very large — only the first 20,000 lines are shown.',
    openExternally: 'Open externally',
    viewSource: 'Source',
    unsupportedPreviewTitle: 'Preview not available',
    unsupportedPreview:
      'This file type cannot be previewed inside Muse Studio. Open it with the default desktop app instead.',
    legacyOfficeTitle: 'Legacy Office format',
    legacyOfficeHint:
      'Legacy .doc/.ppt/.rtf files cannot be previewed inline. Re-save as .docx/.pptx or open the file externally.',
    pdfLoadFailed: 'Could not load PDF.',
    previousPage: 'Previous page',
    nextPage: 'Next page',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    workbookLoadFailed: 'Could not read this spreadsheet.',
    emptySheet: 'This sheet is empty.',
    tableTruncated: 'Large sheet — showing the first 800 rows and 80 columns.',
    presentationLoadFailed: 'Could not render this presentation.',
    documentLoadFailed: 'Could not render this document.',
    openPreview: 'Preview',
    previewTabTitle: 'Localhost Preview',
    previewUrlPlaceholder: 'http://localhost:3000',
    previewGo: 'Go',
    previewReload: 'Reload',
    previewOpenBrowser: 'Open in browser',
    previewInvalidUrl: 'Enter a valid http:// or https:// URL.',
    previewEmptyTitle: 'Preview your local app',
    previewEmptyDesc:
      'Start a dev server in the terminal (for example npm run dev), then open its localhost URL here.',
    deviceDesktop: 'Desktop',
    deviceTablet: 'Tablet',
    deviceMobile: 'Mobile',
    terminalTitle: 'Terminal',
    showTerminal: 'Show terminal',
    hideTerminal: 'Hide terminal',
    terminalNew: 'New terminal',
    terminalClose: 'Close terminal',
    terminalClear: 'Clear terminal',
    terminalStop: 'Stop',
    terminalPlaceholder: 'Type a command and press Enter…',
    terminalRunning: 'Running…',
    terminalWelcome: 'Run a command in the project folder. Try "npm run dev", "git status" or "dir".',
    terminalStopped: 'Command stopped.',
    resizeTerminal: 'Drag to resize terminal',
  },
  vi: {
    collapseSidebar: 'Thu gọn thanh bên',
    expandSidebar: 'Mở rộng thanh bên',
    browseFolder: 'Chọn thư mục',
    tokensLabel: 'token',
    quotaTooltip: 'Hạn mức còn lại — nhấn để làm mới',
    openCodeCostTooltip: 'Chỉ có model và chi phí do CLI báo; app không đọc được hạn mức còn lại của nhà cung cấp. Nhấn để làm mới.',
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
    errorQuotaTitle: 'Đã hết hạn mức sử dụng / token',
    errorGenericTitle: 'CLI báo lỗi',
    errorRecoversAt: 'Dự kiến khôi phục lúc',
    errorReadyToRetry: 'Đã qua thời gian giới hạn — bạn có thể thử lại ngay',
    errorHintQuota: 'Đổi sang model còn dùng được, kết nối provider hoặc đợi đến thời gian khôi phục bên trên.',
    errorClose: 'Đóng',
    errorToastQuota: 'Đã hết hạn mức — xem thời gian khôi phục phía trên',
    errorToastGeneric: 'CLI báo lỗi — xem chi tiết phía trên',
    interactivePermissionTitle: 'OpenCode cần phê duyệt',
    interactiveAllowOnce: 'Cho phép 1 lần',
    interactiveAllowAlways: 'Luôn cho phép',
    interactiveReject: 'Từ chối',
    interactiveActionLabel: 'Hành động',
    interactiveResourcesLabel: 'Mục tiêu',
    interactiveQuestionTitle: 'OpenCode cần bạn lựa chọn',
    interactiveSubmit: 'Gửi lựa chọn',
    interactiveCancel: 'Hủy',
    interactiveTextPlaceholder: 'Nhập câu trả lời…',
    interactiveRespondHint: 'Chọn một phương án bên dưới để tiếp tục',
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
    tabChat: 'Trò chuyện',
    tabWorkspace: 'Không gian làm việc',
    loading: 'Đang tải…',
    retry: 'Thử lại',
    explorerTitle: 'Trình duyệt tệp',
    refreshExplorer: 'Làm mới danh sách tệp',
    emptyFolder: 'Thư mục trống',
    workspaceTabHint: 'Mở một tệp từ trình duyệt tệp',
    workspaceEmptyTitle: 'Mở thư mục dự án',
    workspaceEmptyDesc:
      'Chọn thư mục để duyệt tệp, xem mã nguồn và tài liệu, chạy xem trước localhost và dùng terminal.',
    workspaceWelcomeTitle: 'Không gian làm việc đã sẵn sàng',
    workspaceWelcomeDesc:
      'Chọn một tệp trong Trình duyệt tệp để xem mã hoặc xem trước tài liệu, mở tab xem trước localhost, hoặc chạy lệnh trong terminal bên dưới.',
    toggleExplorer: 'Ẩn/hiện trình duyệt tệp',
    closeTab: 'Đóng thẻ',
    copyCode: 'Sao chép mã',
    wordWrap: 'Bật/tắt xuống dòng',
    linesLabel: 'dòng',
    binaryFile: 'Tệp có vẻ là dữ liệu nhị phân nên không thể hiển thị dưới dạng văn bản.',
    fileTruncated: 'Tệp rất lớn — chỉ hiển thị 20.000 dòng đầu tiên.',
    openExternally: 'Mở bằng ứng dụng ngoài',
    viewSource: 'Mã nguồn',
    unsupportedPreviewTitle: 'Không hỗ trợ xem trước',
    unsupportedPreview:
      'Không thể xem trước loại tệp này trong Muse Studio. Hãy mở bằng ứng dụng mặc định của hệ điều hành.',
    legacyOfficeTitle: 'Định dạng Office cũ',
    legacyOfficeHint:
      'Không thể xem trước trực tiếp tệp .doc/.ppt/.rtf cũ. Hãy lưu lại dưới dạng .docx/.pptx hoặc mở bằng ứng dụng ngoài.',
    pdfLoadFailed: 'Không thể tải PDF.',
    previousPage: 'Trang trước',
    nextPage: 'Trang sau',
    zoomIn: 'Phóng to',
    zoomOut: 'Thu nhỏ',
    workbookLoadFailed: 'Không thể đọc bảng tính này.',
    emptySheet: 'Trang tính này trống.',
    tableTruncated: 'Bảng tính lớn — chỉ hiển thị 800 dòng và 80 cột đầu tiên.',
    presentationLoadFailed: 'Không thể hiển thị bài trình chiếu này.',
    documentLoadFailed: 'Không thể hiển thị tài liệu này.',
    openPreview: 'Xem trước',
    previewTabTitle: 'Xem trước Localhost',
    previewUrlPlaceholder: 'http://localhost:3000',
    previewGo: 'Mở',
    previewReload: 'Tải lại',
    previewOpenBrowser: 'Mở trong trình duyệt',
    previewInvalidUrl: 'Nhập URL http:// hoặc https:// hợp lệ.',
    previewEmptyTitle: 'Xem trước ứng dụng cục bộ',
    previewEmptyDesc:
      'Hãy khởi động máy chủ dev trong terminal (ví dụ npm run dev), sau đó mở địa chỉ localhost của nó tại đây.',
    deviceDesktop: 'Máy tính',
    deviceTablet: 'Máy tính bảng',
    deviceMobile: 'Điện thoại',
    terminalTitle: 'Terminal',
    showTerminal: 'Hiện terminal',
    hideTerminal: 'Ẩn terminal',
    terminalNew: 'Terminal mới',
    terminalClose: 'Đóng terminal',
    terminalClear: 'Xóa terminal',
    terminalStop: 'Dừng',
    terminalPlaceholder: 'Nhập lệnh và nhấn Enter…',
    terminalRunning: 'Đang chạy…',
    terminalWelcome: 'Chạy lệnh trong thư mục dự án. Thử "npm run dev", "git status" hoặc "dir".',
    terminalStopped: 'Đã dừng lệnh.',
    resizeTerminal: 'Kéo để đổi kích thước terminal',
  },
};
